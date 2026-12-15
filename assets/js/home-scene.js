(function () {
  'use strict';

  const hero = document.querySelector('.home-hero');
  if (!hero) return;
  const art = hero.querySelector('[data-scene-art]');
  const canvas = hero.querySelector('.home-sculpture');
  const dust = hero.querySelector('.home-dust');
  const ctx = dust.getContext('2d');
  const controls = hero.querySelector('.home-scenes');
  const buttons = controls.querySelectorAll('[data-scene]');

  const spin = hero.querySelector('.home-spin');
  const tau = 2 * Math.PI;
  const pointer = { x: 0, y: 0 };
  let drag,
    dragged = false,
    angle = 0,
    velocity = 0,
    tilt = 0;
  let x = 0,
    y = 0,
    phase = 0,
    last = 0,
    frame,
    visible = true;

  // The three lights cross the knot at different speeds. Each waypoint has a
  // tangent so both the head and its short trail turn smoothly at the rim.
  const trailLength = 56;
  const trails = new Float32Array(3 * trailLength * 4);
  function waypoint(direction) {
    const a = direction + (Math.random() - 0.5) * 2.1;
    const bend = (Math.random() < 0.5 ? -1 : 1) * (1.2 + Math.random());
    return { x: 4.26 * Math.cos(a), y: 3.55 * Math.sin(a), dx: -bend * Math.sin(a), dy: bend * Math.cos(a) };
  }
  const flights = [6, 8, 10].map((count, i) => {
    const axis = (i * Math.PI) / 3 + Math.random() * 0.4;
    return {
      axis,
      lap: 0,
      offset: 0.15 + i * 0.31,
      points: Array.from({ length: count }, (_, j) => waypoint(axis + j * Math.PI))
    };
  });

  function updateTrails() {
    let index = 0;
    for (const flight of flights) {
      const points = flight.points;
      const lap = Math.floor(phase / tau);
      // Leave the active segment intact while choosing the next crossings.
      if (lap !== flight.lap) {
        for (let i = 2; i < points.length; i++) points[i] = waypoint(flight.axis + i * Math.PI);
        flight.lap = lap;
      }
      const head = (phase / tau) * points.length + flight.offset;
      for (let i = 0; i < trailLength; i++) {
        const fade = (i + 1) / trailLength;
        const pos = head - (1 - fade) * 0.11;
        const leg = Math.floor(pos);
        const a = points[leg % points.length],
          b = points[(leg + 1) % points.length];
        const u = pos - leg,
          v = 1 - u,
          mix = u * u * (3 - 2 * u);
        trails[index++] = a.x + (b.x - a.x) * mix + 3 * u * v * (v * a.dx - u * b.dx);
        trails[index++] = a.y + (b.y - a.y) * mix + 3 * u * v * (v * a.dy - u * b.dy);
        // Alternate near and far passes, with actual occlusion by the WebGL mesh.
        trails[index++] = (leg % 2 ? -2.25 : 2.25) * Math.sin(Math.PI * u);
        trails[index++] = fade;
      }
    }
  }

  // The WebGL mesh sweeps a tube around a trefoil. Its two coordinates are
  // angles along the knot and around the tube, also used by the light trails.
  function makeSculpture() {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: true });
    if (!gl) return null;

    function link(vertex, fragment) {
      const program = gl.createProgram();
      function compile(type, source) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          throw new Error(gl.getShaderInfoLog(shader));
        }
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
      }
      compile(gl.VERTEX_SHADER, vertex);
      compile(gl.FRAGMENT_SHADER, fragment);
      gl.bindAttribLocation(program, 0, 'point');
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
      return program;
    }

    const program = link(
      `
      attribute vec2 point;
      uniform vec3 turn;
      uniform vec2 scale;
      varying vec3 normal, position;
      varying vec2 uv;
      varying float shade;
      vec3 curve(float t) {
        return vec3(sin(t) + 2.0*sin(2.0*t), 2.0*cos(2.0*t) - cos(t), -sin(3.0*t));
      }
      mat2 rotate(float a) {
        return mat2(cos(a), sin(a), -sin(a), cos(a));
      }
      vec3 orient(vec3 p) {
        p.xy = rotate(turn.z)*p.xy;
        p.yz = rotate(turn.x)*p.yz;
        p.xz = rotate(turn.y)*p.xz;
        return p;
      }
      void main() {
        vec2 angles = point;
        uv = angles;
        float t = angles.x;
        vec3 tangent = normalize(curve(t+.002) - curve(t-.002));
        vec3 axis = normalize(cross(tangent, vec3(0.,0.,1.)));
        vec3 radial = axis*cos(angles.y) + cross(axis,tangent)*sin(angles.y);
        // Estimate how much light is blocked by the other strands.
        shade = 1.;
        for (int i = -3; i <= 3; i++) {
          vec3 d = curve(t + 3.14159 + float(i)*.24) - curve(t) - .645*radial;
          shade -= max(0.,dot(radial,normalize(d))) * .6/(dot(d,d)+.3);
        }
        shade = clamp(shade,.35,1.);
        normal = orient(radial);
        position = orient(curve(t) + .645*radial);
        gl_Position = vec4(position.xy*scale, -position.z*.18, 1.-position.z*.046);
      }
    `,
      `
      precision highp float;
      uniform float clock;
      uniform float energy;
      varying vec3 normal, position;
      varying vec2 uv;
      varying float shade;

      // Studio softboxes reflected in blue titanium and its inlaid light guides.
      float strip(float d, float width) {
        return 1. - smoothstep(0.,width,abs(d));
      }
      void main() {
        vec3 n = normalize(normal);
        vec3 eye = normalize(vec3(0.,0.,21.74)-position);
        vec3 r = reflect(-eye,n);
        float edge = pow(1.-clamp(dot(n,eye),0.,1.),3.);
        float k = dot(r,vec3(.36,.91,-.17));
        float h = dot(r,vec3(-.85,.23,.47));
        float reflection = .82*strip(k-.64,.38) + .36*strip(k+.36,.12)
                         + 1.2*strip(k-.81,.048) + .72*strip(h+.79,.12);
        vec3 steel = vec3(.028,.057,.116) + reflection*vec3(.77,.89,1.);
        steel += vec3(.37,.65,1.)*strip(k+.78,.25);
        steel += vec3(.39,.23,.92)*strip(h-.89,.16);
        steel += vec3(.82,.94,1.)*strip(h+.59,.028);
        steel += vec3(.25,.55,1.)*edge;

        // Three repeating sections meet without a seam on the closed surface.
        float axis = uv.y + .55*sin(uv.x*3.);
        float belt = abs(cos(axis));
        float glass = 1.-smoothstep(.43,.47,belt);
        float channel = uv.x*6. + 2.*uv.y;
        float pulse = pow(.5+.5*cos(channel-clock*6.),7.);
        float streak = pow(.5+.5*cos(channel+clock*3.+2.1),12.);
        float joint = strip(sin(9.*uv.x+.35*cos(2.*axis)),.085);
        steel *= 1.-.8*joint;
        vec3 neon = mix(vec3(.04,.74,1.),vec3(.52,.21,1.), .5+.5*sin(uv.x*3.+clock*2.));
        vec3 color = mix(steel,steel*vec3(.10,.28,.68)+vec3(.0,.04,.2),glass);
        color *= shade*(.54+.5*smoothstep(-2.7,1.3,position.z));
        float rail = strip(belt-.43,.042) + .50*strip(belt-.55,.017);
        float fiber = strip(belt-.15,.025) + strip(belt-.25,.018);
        float dial = smoothstep(.1,.75,cos(uv.x*156.))*strip(belt-.67,.049);
        float flow = .15+.96*pulse+.62*streak+energy*.55;
        color += neon*(rail + glass*flow*.53 + (fiber+.5*dial)*flow);
        color += vec3(.12,.8,1.)*strip(belt,.047)*(.6+flow);
        color += vec3(.8,1.,1.)*(pulse+.4*energy)*(rail+.5*fiber);
        gl_FragColor = vec4(color,1.);
      }
    `
    );
    const streaks = link(
      `
      attribute vec4 point;
      uniform vec2 scale;
      uniform float size;
      varying float fade;
      void main() {
        fade=point.w;
        float w=1.-point.z*.046;
        gl_Position=vec4(point.xy*scale,-point.z*.18,w);
        gl_PointSize=size*(fade>.999 ? 1. : .14+.26*fade)/w;
      }
      `,
      `
      precision mediump float;
      varying float fade;
      uniform vec3 ink;
      void main() {
        float d=length(gl_PointCoord-.5)*2.;
        float core=1.-smoothstep(.10,.26,d);
        float glow=1.-smoothstep(0.,1.,d);
        vec3 color=mix(ink,vec3(1.),core*fade);
        float alpha=fade>.999 ? core+.68*glow*glow : fade*fade*(.36*core+.18*glow);
        gl_FragColor=vec4(color,min(alpha,1.));
      }
      `
    );
    const trailBuffer = gl.createBuffer();
    const trailScale = gl.getUniformLocation(streaks, 'scale');
    const trailSize = gl.getUniformLocation(streaks, 'size');
    const trailInk = gl.getUniformLocation(streaks, 'ink');
    const rows = 288,
      cols = 56;
    const vertices = [],
      indices = [];
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= cols; j++) {
        vertices.push((2 * Math.PI * i) / rows, (2 * Math.PI * j) / cols);
        if (i === rows || j === cols) continue;
        const a = i * (cols + 1) + j,
          b = a + cols + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    const meshBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, meshBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    const turn = gl.getUniformLocation(program, 'turn');
    const scale = gl.getUniformLocation(program, 'scale');
    const clock = gl.getUniformLocation(program, 'clock');
    const energy = gl.getUniformLocation(program, 'energy');
    gl.enable(gl.DEPTH_TEST);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return function drawKnot(light) {
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, meshBuffer);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const radius = Math.min(canvas.width, canvas.height) * 0.208;
      gl.uniform2f(scale, radius / canvas.width, radius / canvas.height);
      gl.uniform3f(
        turn,
        0.27 * Math.cos(phase) + 0.1 * Math.sin(phase * 2) + y * 0.35 + tilt,
        0.39 * Math.sin(phase) + x * 0.52,
        phase / 3 - 0.23 + 0.065 * Math.sin(phase * 2) + angle
      );
      gl.uniform1f(clock, phase);
      gl.uniform1f(energy, Math.min(1, Math.abs(velocity) * 0.45));
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);

      updateTrails();
      gl.useProgram(streaks);
      gl.bindBuffer(gl.ARRAY_BUFFER, trailBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, trails, gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
      gl.uniform2f(trailScale, radius / canvas.width, radius / canvas.height);
      gl.uniform1f(trailSize, Math.max(15, radius * 0.25));
      gl.uniform3f(trailInk, 0.06, light ? 0.39 : 0.92, 1);
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      gl.drawArrays(gl.POINTS, 0, trails.length / 4);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    };
  }

  let drawKnot;
  function initKnot() {
    try {
      drawKnot = makeSculpture();
    } catch (error) {
      console.warn('3D scene unavailable', error);
    }
    hero.classList.toggle('has-sculpture', Boolean(drawKnot));
  }

  // Draw the far field first, then the suspended model on its own depth buffer.
  const particles = Array.from({ length: 245 }, () => ({
    x: Math.random(),
    y: Math.random(),
    z: Math.random(),
    phase: Math.random() * tau
  }));

  function render() {
    const alloy = hero.dataset.view === 'alloy';
    const light = document.documentElement.dataset.theme !== 'dark';
    if (alloy && drawKnot) drawKnot(light);
    if (!ctx) return;
    const w = dust.width,
      h = dust.height;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.fillStyle = alloy ? (light ? '#2563d0' : '#80dfff') : '#ffca83';
    for (const p of particles) {
      const t = (p.z + phase / tau) % 1;
      const depth = 1 / (0.6 + 1.8 * t);
      const u = (p.x - 0.5) * depth + 0.5 - x * depth * 0.036;
      const v = (p.y - 0.5) * depth + 0.5 - y * depth * 0.038;
      if (u < 0 || u > 1 || v < 0 || v > 1) continue;
      // Fade to zero at each end of the depth range before a particle recycles.
      ctx.globalAlpha = Math.sin(t * Math.PI) ** 2 * (0.52 + 0.38 * Math.sin(p.phase + phase * 3));
      ctx.beginPath();
      ctx.arc(u * w, v * h, depth * Math.min(h, 800) * 0.0019, 0, tau);
      ctx.fill();
    }
    ctx.restore();
  }

  function animate(now) {
    frame = requestAnimationFrame(animate);
    const dt = last ? Math.min(0.08, (now - last) / 1000) : 0;
    last = now;
    // A third of a turn exactly maps this threefold knot onto itself. Never
    // rewind its angle. All the shaders and the surrounding lights share time.
    if (!drag) {
      phase += (dt * tau) / 12;
      const decay = Math.exp(-dt * 2.45);
      angle += (velocity * (1 - decay)) / 2.45;
      velocity *= decay;
      tilt *= Math.exp(-dt * 1.7);
    }
    const ease = 1 - Math.exp(-dt * 5);
    x += (pointer.x - x) * ease;
    y += (pointer.y - y) * ease;
    render();
  }

  function sync() {
    cancelAnimationFrame(frame);
    frame = null;
    last = 0;
    if (!visible || document.hidden) return;
    render();
    if (document.body.dataset.homeFx === 'on') frame = requestAnimationFrame(animate);
    else velocity = 0;
  }

  function resize() {
    const ratio = Math.min(1.55, Math.max(1.15, devicePixelRatio));
    for (const layer of [canvas, dust]) {
      if (!layer.clientWidth) continue;
      layer.width = Math.round(layer.clientWidth * ratio);
      layer.height = Math.round(layer.clientHeight * ratio);
    }
    sync();
  }

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    drawKnot = null;
    hero.classList.remove('has-sculpture');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    initKnot();
    resize();
  });
  initKnot();
  controls.hidden = false;
  for (const button of buttons) {
    button.addEventListener('click', () => {
      art.src = button.dataset.art;
      hero.dataset.view = button.dataset.scene;
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
      resize();
    });
  }
  // Direct manipulation remains available when automatic motion is paused.
  spin.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    spin.setPointerCapture(event.pointerId);
    dragged = false;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, stamp: event.timeStamp, distance: 0 };
    velocity = 0;
  });
  spin.addEventListener('pointermove', (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x,
      dy = event.clientY - drag.y;
    const rotation = (dx * 4) / spin.clientWidth;
    const speed = (rotation * 1000) / Math.max(8, event.timeStamp - drag.stamp);
    angle += rotation;
    tilt = Math.max(-1, Math.min(1, tilt + (dy * 3) / spin.clientHeight));
    velocity = frame ? 0.5 * velocity + 0.5 * Math.max(-5, Math.min(5, speed)) : 0;
    drag.distance += Math.hypot(dx, dy);
    dragged = drag.distance > 4;
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.stamp = event.timeStamp;
    if (!frame) render();
  });
  spin.addEventListener('lostpointercapture', (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    if (event.timeStamp - drag.stamp > 100 || !frame) velocity = 0;
    drag = null;
  });
  spin.addEventListener('click', (event) => {
    if (event.detail && dragged) return;
    if (frame) velocity = 2.7;
    else {
      angle += Math.PI / 8;
      render();
    }
  });
  hero.addEventListener('pointermove', (event) => {
    const rect = hero.getBoundingClientRect();
    pointer.x = (2 * (event.clientX - rect.left)) / rect.width - 1;
    pointer.y = (2 * (event.clientY - rect.top)) / rect.height - 1;
  });
  hero.addEventListener('pointerleave', () => {
    pointer.x = pointer.y = 0;
  });
  new MutationObserver(sync).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme']
  });
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['data-home-fx'] });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(hero);
  document.addEventListener('visibilitychange', sync);

  new ResizeObserver(resize).observe(dust);
  resize();
})();
