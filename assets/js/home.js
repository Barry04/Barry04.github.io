(function () {
  'use strict';

  var root = document.documentElement;
  var body = document.body;
  if (!body || !body.classList.contains('page-home')) return;

  var FX_STORAGE_KEY = 'barry-home-fx';
  var NARROW_BREAKPOINT = 768;
  var reducedQuery = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

  function readStoredFx() {
    try {
      var val = localStorage.getItem(FX_STORAGE_KEY);
      if (val === 'on' || val === 'off') return val;
    } catch (e) {}
    return null;
  }

  function writeStoredFx(val) {
    try {
      localStorage.setItem(FX_STORAGE_KEY, val);
    } catch (e) {}
  }

  function isDarkTheme() {
    return root.getAttribute('data-theme') === 'dark';
  }

  function prefersReducedMotion() {
    return Boolean(reducedQuery && reducedQuery.matches);
  }

  function triggerThemeToggle() {
    var themeBtn = document.querySelector('[data-theme-toggle]');
    if (themeBtn && typeof themeBtn.click === 'function') {
      themeBtn.click();
    }
  }

  var storedFx = readStoredFx();
  var fxEnabled = storedFx !== null ? storedFx === 'on' : !prefersReducedMotion();

  /* =========================================================================
   * 1. Canvas 电光蓝 × 冰青 × 极光靛节点拓扑背景 ([data-home-canvas])
   * ======================================================================= */
  var canvas = document.querySelector('[data-home-canvas]');
  var ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;

  var canvasState = {
    width: 0,
    height: 0,
    dpr: 1,
    isNarrow: false,
    nodes: [],
    pulses: [],
    pulseCooldownMs: 0,
    rafId: null,
    lastTime: 0,
    palette: null,
    pointer: { x: -9999, y: -9999, active: false }
  };

  function getCanvasPalette() {
    if (isDarkTheme()) {
      return {
        nodePrimary: 'rgba(96, 165, 250, 0.34)',
        nodeSecondary: 'rgba(56, 189, 248, 0.28)',
        nodeHubRing: 'rgba(129, 140, 248, 0.18)',
        nodeActive: 'rgba(147, 197, 253, 0.68)',
        edgeRgb: '96, 165, 250',
        edgeMaxAlpha: 0.14,
        pointerRgb: '56, 189, 248',
        pointerMaxAlpha: 0.25,
        pulseCore: 'rgba(129, 140, 248, 0.92)',
        pulseHalo: 'rgba(56, 189, 248, 0.24)',
        pulseTrailRgb: '129, 140, 248'
      };
    }
    return {
      nodePrimary: 'rgba(37, 99, 235, 0.24)',
      nodeSecondary: 'rgba(8, 145, 178, 0.21)',
      nodeHubRing: 'rgba(79, 70, 229, 0.14)',
      nodeActive: 'rgba(37, 99, 235, 0.56)',
      edgeRgb: '37, 99, 235',
      edgeMaxAlpha: 0.11,
      pointerRgb: '8, 145, 178',
      pointerMaxAlpha: 0.20,
      pulseCore: 'rgba(37, 99, 235, 0.84)',
      pulseHalo: 'rgba(79, 70, 229, 0.20)',
      pulseTrailRgb: '79, 70, 229'
    };
  }

  function getLinkDistance() {
    return canvasState.isNarrow ? 122 : 158;
  }

  function getPointerDistance() {
    return canvasState.isNarrow ? 125 : 176;
  }

  function seedNodes(width, height, isNarrow) {
    /* 桌面 42 节点（38~46），窄屏 20 节点（18~22），用分层抖动网格保证静帧分布均衡。 */
    var count = isNarrow ? 20 : 42;
    var cols = isNarrow ? 4 : 7;
    var rows = Math.ceil(count / cols);
    var cellW = width / cols;
    var cellH = height / rows;
    var nodes = [];

    for (var i = 0; i < count; i++) {
      var col = i % cols;
      var row = Math.floor(i / cols);
      var jitterX = (0.14 + Math.random() * 0.72) * cellW;
      var jitterY = (0.14 + Math.random() * 0.72) * cellH;
      var angle = Math.random() * Math.PI * 2;
      var speed = 0.11 + Math.random() * 0.19;

      nodes.push({
        x: Math.max(12, Math.min(width - 12, col * cellW + jitterX)),
        y: Math.max(12, Math.min(height - 12, row * cellH + jitterY)),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 1.25 + Math.random() * 1.05,
        secondary: i % 3 === 0,
        hub: i % 5 === 0
      });
    }
    return nodes;
  }

  function pickPulseEdge(nodes, maxDist, existingPulses) {
    var maxDistSq = maxDist * maxDist;
    var candidates = [];

    for (var i = 0; i < nodes.length; i++) {
      for (var j = i + 1; j < nodes.length; j++) {
        var dx = nodes[j].x - nodes[i].x;
        var dy = nodes[j].y - nodes[i].y;
        var distSq = dx * dx + dy * dy;
        if (distSq > 900 && distSq < maxDistSq) {
          var duplicated = false;
          for (var k = 0; k < existingPulses.length; k++) {
            var p = existingPulses[k];
            if ((p.from === i && p.to === j) || (p.from === j && p.to === i)) {
              duplicated = true;
              break;
            }
          }
          if (!duplicated) candidates.push([i, j]);
        }
      }
    }

    if (!candidates.length) return null;
    var pair = candidates[Math.floor(Math.random() * candidates.length)];
    var reverse = Math.random() < 0.5;
    return {
      from: reverse ? pair[1] : pair[0],
      to: reverse ? pair[0] : pair[1],
      progress: 0,
      speed: 0.0032 + Math.random() * 0.0020
    };
  }

  function seedPulses() {
    var targetCount = canvasState.isNarrow ? 1 : 2;
    var maxDist = getLinkDistance();
    var pulses = [];

    for (var i = 0; i < targetCount; i++) {
      var pulse = pickPulseEdge(canvasState.nodes, maxDist, pulses);
      if (pulse) {
        pulse.progress = 0.28 + i * 0.34;
        pulses.push(pulse);
      }
    }
    canvasState.pulses = pulses;
    canvasState.pulseCooldownMs = 2500 + Math.random() * 1500;
  }

  function resizeCanvas(forceReseed) {
    if (!canvas || !ctx) return;
    var nextWidth = Math.max(1, window.innerWidth || root.clientWidth || 1);
    var nextHeight = Math.max(1, window.innerHeight || root.clientHeight || 1);
    var nextDpr = Math.min(window.devicePixelRatio || 1, 2);
    var nextNarrow = nextWidth < NARROW_BREAKPOINT;
    var prevWidth = canvasState.width;
    var prevHeight = canvasState.height;
    var breakpointChanged = nextNarrow !== canvasState.isNarrow;

    canvasState.width = nextWidth;
    canvasState.height = nextHeight;
    canvasState.dpr = nextDpr;
    canvasState.isNarrow = nextNarrow;

    canvas.width = Math.round(nextWidth * nextDpr);
    canvas.height = Math.round(nextHeight * nextDpr);
    canvas.style.width = nextWidth + 'px';
    canvas.style.height = nextHeight + 'px';
    ctx.setTransform(nextDpr, 0, 0, nextDpr, 0, 0);

    if (forceReseed || !canvasState.nodes.length || breakpointChanged) {
      canvasState.nodes = seedNodes(nextWidth, nextHeight, nextNarrow);
      seedPulses();
    } else if (prevWidth > 0 && prevHeight > 0) {
      var scaleX = nextWidth / prevWidth;
      var scaleY = nextHeight / prevHeight;
      for (var i = 0; i < canvasState.nodes.length; i++) {
        var n = canvasState.nodes[i];
        n.x = Math.max(8, Math.min(nextWidth - 8, n.x * scaleX));
        n.y = Math.max(8, Math.min(nextHeight - 8, n.y * scaleY));
      }
    }

    drawCanvasFrame(0);
  }

  function stepCanvas(dtFactor) {
    var nodes = canvasState.nodes;
    var w = canvasState.width;
    var h = canvasState.height;
    var pad = 20;

    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      n.x += n.vx * dtFactor;
      n.y += n.vy * dtFactor;

      if (n.x < -pad) n.x = w + pad;
      else if (n.x > w + pad) n.x = -pad;

      if (n.y < -pad) n.y = h + pad;
      else if (n.y > h + pad) n.y = -pad;
    }

    var targetPulses = canvasState.isNarrow ? 1 : 2;
    var maxDist = getLinkDistance();
    var breakDistSq = (maxDist * 1.18) * (maxDist * 1.18);

    for (var pIdx = canvasState.pulses.length - 1; pIdx >= 0; pIdx--) {
      var pulse = canvasState.pulses[pIdx];
      var fromNode = nodes[pulse.from];
      var toNode = nodes[pulse.to];
      if (!fromNode || !toNode) {
        canvasState.pulses.splice(pIdx, 1);
        continue;
      }
      var dx = toNode.x - fromNode.x;
      var dy = toNode.y - fromNode.y;
      pulse.progress += pulse.speed * dtFactor;
      if (pulse.progress >= 1 || dx * dx + dy * dy > breakDistSq) {
        canvasState.pulses.splice(pIdx, 1);
      }
    }

    /* 缓慢柔和的信号脉冲节律：每次发射间隔 2.5s–4s，保持算法静谧感。 */
    if (canvasState.pulses.length < targetPulses) {
      canvasState.pulseCooldownMs -= dtFactor * 16.67;
      if (canvasState.pulseCooldownMs <= 0) {
        var nextPulse = pickPulseEdge(nodes, maxDist, canvasState.pulses);
        if (nextPulse) {
          canvasState.pulses.push(nextPulse);
          canvasState.pulseCooldownMs = 2500 + Math.random() * 1500;
        } else {
          canvasState.pulseCooldownMs = 800;
        }
      }
    }
  }

  function drawCanvasFrame(dtFactor) {
    if (!canvas || !ctx) return;
    if (dtFactor > 0) stepCanvas(dtFactor);

    var w = canvasState.width;
    var h = canvasState.height;
    var nodes = canvasState.nodes;
    var palette = canvasState.palette || getCanvasPalette();
    var maxDist = getLinkDistance();
    var maxDistSq = maxDist * maxDist;
    var pointer = canvasState.pointer;
    var pointerActive = fxEnabled && pointer.active;
    var pointerDist = getPointerDistance();
    var pointerDistSq = pointerDist * pointerDist;

    ctx.clearRect(0, 0, w, h);

    /* 1. 节点间距离阈值连线（超细 0.75px 线条，克制低透明） */
    ctx.lineWidth = 0.75;
    for (var i = 0; i < nodes.length; i++) {
      var a = nodes[i];
      for (var j = i + 1; j < nodes.length; j++) {
        var b = nodes[j];
        var dx = b.x - a.x;
        var dy = b.y - a.y;
        var distSq = dx * dx + dy * dy;
        if (distSq < maxDistSq) {
          var ratio = 1 - Math.sqrt(distSq) / maxDist;
          var alpha = (ratio * ratio * palette.edgeMaxAlpha).toFixed(3);
          ctx.strokeStyle = 'rgba(' + palette.edgeRgb + ', ' + alpha + ')';
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }

    /* 2. 非触控指针近邻柔和共振连线 */
    if (pointerActive) {
      ctx.lineWidth = 0.85;
      for (var p = 0; p < nodes.length; p++) {
        var pn = nodes[p];
        var pdx = pn.x - pointer.x;
        var pdy = pn.y - pointer.y;
        var pDistSq = pdx * pdx + pdy * pdy;
        if (pDistSq < pointerDistSq) {
          var pRatio = 1 - Math.sqrt(pDistSq) / pointerDist;
          var pAlpha = (pRatio * palette.pointerMaxAlpha).toFixed(3);
          ctx.strokeStyle = 'rgba(' + palette.pointerRgb + ', ' + pAlpha + ')';
          ctx.beginPath();
          ctx.moveTo(pointer.x, pointer.y);
          ctx.lineTo(pn.x, pn.y);
          ctx.stroke();
        }
      }
    }

    /* 3. 信号脉冲沿连线缓慢游走 */
    for (var s = 0; s < canvasState.pulses.length; s++) {
      var pulse = canvasState.pulses[s];
      var from = nodes[pulse.from];
      var to = nodes[pulse.to];
      if (!from || !to) continue;

      var t = pulse.progress;
      var px = from.x + (to.x - from.x) * t;
      var py = from.y + (to.y - from.y) * t;
      var tailT = Math.max(0, t - 0.16);
      var tx = from.x + (to.x - from.x) * tailT;
      var ty = from.y + (to.y - from.y) * tailT;

      ctx.strokeStyle = 'rgba(' + palette.pulseTrailRgb + ', 0.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(px, py);
      ctx.stroke();

      ctx.fillStyle = palette.pulseHalo;
      ctx.beginPath();
      ctx.arc(px, py, 4.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = palette.pulseCore;
      ctx.beginPath();
      ctx.arc(px, py, 1.65, 0, Math.PI * 2);
      ctx.fill();
    }

    /* 4. 节点本体与精密节点环 */
    for (var k = 0; k < nodes.length; k++) {
      var node = nodes[k];
      var nearPointer = false;
      if (pointerActive) {
        var ndx = node.x - pointer.x;
        var ndy = node.y - pointer.y;
        nearPointer = ndx * ndx + ndy * ndy < pointerDistSq;
      }

      if (node.hub || nearPointer) {
        ctx.strokeStyle = nearPointer ? palette.nodeActive : palette.nodeHubRing;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.r + (nearPointer ? 3.4 : 2.6), 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = nearPointer
        ? palette.nodeActive
        : node.secondary
          ? palette.nodeSecondary
          : palette.nodePrimary;
      ctx.beginPath();
      ctx.arc(node.x, node.y, node.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function stopCanvasLoop() {
    if (canvasState.rafId !== null) {
      window.cancelAnimationFrame(canvasState.rafId);
      canvasState.rafId = null;
    }
    canvasState.lastTime = 0;
  }

  function tickCanvas(now) {
    if (!fxEnabled || document.hidden) {
      canvasState.rafId = null;
      canvasState.lastTime = 0;
      return;
    }
    var dt = canvasState.lastTime ? Math.min(50, Math.max(4, now - canvasState.lastTime)) : 16.67;
    canvasState.lastTime = now;
    drawCanvasFrame(dt / 16.67);
    canvasState.rafId = window.requestAnimationFrame(tickCanvas);
  }

  function syncCanvasPlayback() {
    if (!canvas || !ctx) return;
    if (fxEnabled && !document.hidden) {
      if (canvasState.rafId === null) {
        canvasState.lastTime = 0;
        canvasState.rafId = window.requestAnimationFrame(tickCanvas);
      }
    } else {
      stopCanvasLoop();
      drawCanvasFrame(0);
    }
  }

  function initCanvas() {
    if (!canvas || !ctx) return;
    canvasState.palette = getCanvasPalette();
    resizeCanvas(true);

    var resizeTimer = null;
    window.addEventListener('resize', function () {
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(function () {
        resizeTimer = null;
        resizeCanvas(false);
      }, 150);
    }, { passive: true });

    window.addEventListener('pointermove', function (e) {
      if (!fxEnabled || e.pointerType === 'touch') {
        canvasState.pointer.active = false;
        return;
      }
      canvasState.pointer.x = e.clientX;
      canvasState.pointer.y = e.clientY;
      canvasState.pointer.active = true;
    }, { passive: true });

    var resetPointer = function () {
      canvasState.pointer.active = false;
    };
    root.addEventListener('pointerleave', resetPointer, { passive: true });
    window.addEventListener('blur', resetPointer, { passive: true });

    document.addEventListener('visibilitychange', syncCanvasPlayback);

    if ('MutationObserver' in window) {
      var themeObserver = new MutationObserver(function () {
        canvasState.palette = getCanvasPalette();
        drawCanvasFrame(0);
      });
      themeObserver.observe(root, {
        attributes: true,
        attributeFilter: ['data-theme']
      });
    }
  }

  /* =========================================================================
   * 2. 卡片与搜索框鼠标追踪聚光灯 ([data-home-spotlight])
   * ======================================================================= */
  var spotlightCards = document.querySelectorAll('[data-home-spotlight]');
  var spotlightStates = [];

  function clearSpotlights() {
    for (var i = 0; i < spotlightStates.length; i++) {
      var state = spotlightStates[i];
      if (state.rafId !== null) {
        window.cancelAnimationFrame(state.rafId);
        state.rafId = null;
      }
      state.card.removeAttribute('data-spotlight-active');
    }
  }

  function initSpotlights() {
    if (!spotlightCards.length) return;

    for (var i = 0; i < spotlightCards.length; i++) {
      (function (card) {
        var state = {
          card: card,
          rafId: null,
          x: 0,
          y: 0
        };
        spotlightStates.push(state);

        function paintSpotlight() {
          state.rafId = null;
          if (!fxEnabled) {
            card.removeAttribute('data-spotlight-active');
            return;
          }
          var rect = card.getBoundingClientRect();
          card.style.setProperty('--mx', (state.x - rect.left).toFixed(1) + 'px');
          card.style.setProperty('--my', (state.y - rect.top).toFixed(1) + 'px');
          card.setAttribute('data-spotlight-active', 'true');
        }

        card.addEventListener('pointerenter', function (e) {
          if (!fxEnabled || e.pointerType === 'touch') return;
          state.x = e.clientX;
          state.y = e.clientY;
          paintSpotlight();
        }, { passive: true });

        card.addEventListener('pointermove', function (e) {
          if (!fxEnabled || e.pointerType === 'touch') return;
          state.x = e.clientX;
          state.y = e.clientY;
          if (state.rafId === null) {
            state.rafId = window.requestAnimationFrame(paintSpotlight);
          }
        }, { passive: true });

        var deactivate = function () {
          if (state.rafId !== null) {
            window.cancelAnimationFrame(state.rafId);
            state.rafId = null;
          }
          card.removeAttribute('data-spotlight-active');
        };

        card.addEventListener('pointerleave', deactivate, { passive: true });
        card.addEventListener('pointercancel', deactivate, { passive: true });
      })(spotlightCards[i]);
    }
  }

  /* =========================================================================
   * 3. 滚动渐进揭幕 ([data-home-reveal])
   * ======================================================================= */
  var revealElements = document.querySelectorAll('[data-home-reveal]');
  var revealObserver = null;
  var revealTimers = [];
  var revealSafetyTimer = null;

  function clearRevealTimers() {
    for (var i = 0; i < revealTimers.length; i++) {
      window.clearTimeout(revealTimers[i]);
    }
    revealTimers = [];
    if (revealSafetyTimer !== null) {
      window.clearTimeout(revealSafetyTimer);
      revealSafetyTimer = null;
    }
  }

  function revealAll() {
    clearRevealTimers();
    if (revealObserver) {
      revealObserver.disconnect();
      revealObserver = null;
    }
    for (var i = 0; i < revealElements.length; i++) {
      revealElements[i].style.transitionDelay = '';
      revealElements[i].setAttribute('data-home-reveal', 'visible');
    }
  }

  function initReveal() {
    if (!revealElements.length) return;

    if (!fxEnabled || !('IntersectionObserver' in window)) {
      revealAll();
      return;
    }

    var viewportThreshold = (window.innerHeight || root.clientHeight || 800) * 0.92;
    var pending = [];

    for (var i = 0; i < revealElements.length; i++) {
      var el = revealElements[i];
      if (el.getBoundingClientRect().top > viewportThreshold) {
        el.setAttribute('data-home-reveal', 'hidden');
        pending.push(el);
      } else {
        el.setAttribute('data-home-reveal', 'visible');
      }
    }

    if (!pending.length) return;

    revealObserver = new IntersectionObserver(function (entries) {
      var visibleOrder = 0;
      for (var j = 0; j < entries.length; j++) {
        var entry = entries[j];
        if (!entry.isIntersecting) continue;
        /* 同批进入视口施加 55ms 错峰 transitionDelay（上限 220ms），过渡后清理行内延迟确保悬停零滞后。 */
        (function (target, delayMs) {
          if (revealObserver) revealObserver.unobserve(target);
          target.style.transitionDelay = delayMs > 0 ? delayMs + 'ms' : '';
          target.setAttribute('data-home-reveal', 'visible');
          if (delayMs > 0) {
            var cleanupId = window.setTimeout(function () {
              target.style.transitionDelay = '';
            }, delayMs + 650);
            revealTimers.push(cleanupId);
          }
        })(entry.target, Math.min(visibleOrder * 55, 220));
        visibleOrder += 1;
      }
    }, { threshold: 0.08 });

    for (var k = 0; k < pending.length; k++) {
      revealObserver.observe(pending[k]);
    }

    /* 1200ms 安全兜底：确保任何视口、快速跳转或整页截图中均不会有元素永久隐藏。 */
    revealSafetyTimer = window.setTimeout(revealAll, 1200);
  }

  /* =========================================================================
   * 4. Hero 主题快捷芯片代理 ([data-home-theme-chip])
   * ======================================================================= */
  function initThemeChips() {
    var chips = document.querySelectorAll('[data-home-theme-chip]');
    for (var i = 0; i < chips.length; i++) {
      chips[i].addEventListener('click', function () {
        triggerThemeToggle();
      });
    }
  }

  /* =========================================================================
   * 5. 交互式 Engineer Terminal Tab ([data-term-tab] / [data-term-panel])
   * ======================================================================= */
  function initTerminalTabs() {
    var tabs = document.querySelectorAll('[data-term-tab]');
    var panels = document.querySelectorAll('[data-term-panel]');
    if (!tabs.length || !panels.length) return;

    function activateTab(tabName, shouldFocus) {
      for (var i = 0; i < tabs.length; i++) {
        var tab = tabs[i];
        var isActive = tab.getAttribute('data-term-tab') === tabName;
        tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
        tab.tabIndex = isActive ? 0 : -1;
        if (isActive && shouldFocus && typeof tab.focus === 'function') {
          tab.focus();
        }
      }
      for (var j = 0; j < panels.length; j++) {
        var panel = panels[j];
        panel.hidden = panel.getAttribute('data-term-panel') !== tabName;
      }
    }

    for (var i = 0; i < tabs.length; i++) {
      (function (tab, index) {
        var isSelected = tab.getAttribute('aria-selected') === 'true';
        tab.tabIndex = isSelected ? 0 : -1;

        tab.addEventListener('click', function () {
          activateTab(tab.getAttribute('data-term-tab'), false);
        });

        tab.addEventListener('keydown', function (e) {
          var nextIdx = -1;
          if (e.key === 'ArrowRight') nextIdx = (index + 1) % tabs.length;
          else if (e.key === 'ArrowLeft') nextIdx = (index - 1 + tabs.length) % tabs.length;
          else if (e.key === 'Home') nextIdx = 0;
          else if (e.key === 'End') nextIdx = tabs.length - 1;

          if (nextIdx !== -1) {
            e.preventDefault();
            activateTab(tabs[nextIdx].getAttribute('data-term-tab'), true);
          }
        });
      })(tabs[i], i);
    }
  }

  /* =========================================================================
   * 6. 全部公开记录前端筛选 ([data-index-filter] / [data-index-count])
   * ======================================================================= */
  function initIndexFilter() {
    var filterBtns = document.querySelectorAll('[data-index-filter]');
    var entriesRoot = document.querySelector('.home-index__entries');
    var countEl = document.querySelector('[data-index-count]');
    if (!filterBtns.length || !entriesRoot) return;

    var rows = entriesRoot.querySelectorAll('.home-index__row');
    var groups = entriesRoot.querySelectorAll('.home-index__group');
    var eraArchive = entriesRoot.querySelector('.era-archive');
    var totalCount = rows.length;

    function isAiRow(row) {
      var tagEl = row.querySelector('.home-index__tags');
      var text = (tagEl ? tagEl.textContent : row.textContent) || '';
      return text.toUpperCase().indexOf('AI') !== -1;
    }

    function applyFilter(mode) {
      var visibleCount = 0;

      for (var b = 0; b < filterBtns.length; b++) {
        var active = filterBtns[b].getAttribute('data-index-filter') === mode;
        filterBtns[b].setAttribute('aria-pressed', active ? 'true' : 'false');
      }

      for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var matched = true;
        if (mode === 'ai') matched = isAiRow(row);
        else if (mode === 'backend') matched = !isAiRow(row);
        row.hidden = !matched;
        if (matched) visibleCount += 1;
      }

      for (var g = 0; g < groups.length; g++) {
        var group = groups[g];
        var groupRows = group.querySelectorAll('.home-index__row');
        var groupHasVisible = false;
        for (var r = 0; r < groupRows.length; r++) {
          if (!groupRows[r].hidden) {
            groupHasVisible = true;
            break;
          }
        }
        group.hidden = !groupHasVisible;
        var prev = group.previousElementSibling;
        if (prev && (prev.tagName === 'H3' || prev.tagName === 'H4')) {
          prev.hidden = !groupHasVisible;
        }
      }

      if (eraArchive) {
        var archiveGroups = eraArchive.querySelectorAll('.home-index__group');
        var archiveHasVisible = false;
        for (var a = 0; a < archiveGroups.length; a++) {
          if (!archiveGroups[a].hidden) {
            archiveHasVisible = true;
            break;
          }
        }
        eraArchive.hidden = !archiveHasVisible;
      }

      if (countEl) {
        countEl.textContent = mode === 'all'
          ? '共 ' + totalCount + ' 篇'
          : visibleCount + ' / ' + totalCount + ' 篇';
      }

      entriesRoot.setAttribute('data-home-reveal', 'visible');
    }

    for (var i = 0; i < filterBtns.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          applyFilter(btn.getAttribute('data-index-filter') || 'all');
        });
      })(filterBtns[i]);
    }

    if (countEl && totalCount > 0) {
      countEl.textContent = '共 ' + totalCount + ' 篇';
    }
  }

  /* =========================================================================
   * 7. ⌘K 快捷指令与公开文章检索面板 ([data-home-cmd-modal])
   * ======================================================================= */
  var cmdState = {
    modal: document.querySelector('[data-home-cmd-modal]'),
    input: null,
    list: null,
    isOpen: false,
    articles: [],
    filtered: [],
    selectedIndex: 0,
    lastFocused: null
  };

  function parseCmdArticles() {
    var scriptEl = document.getElementById('home-cmd-data');
    if (!scriptEl) return [];
    try {
      var raw = (scriptEl.textContent || '').trim();
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function findArchivesHref() {
    var navLink = document.querySelector('.site-nav a[href*="Archives"]');
    return navLink ? navLink.getAttribute('href') : '/resources/Archives.html';
  }

  function getCmdActions() {
    return [
      {
        kind: 'action',
        group: '快捷指令',
        title: isDarkTheme() ? '切换为浅色实验室主题' : '切换为深空曜石主题',
        sub: '即时同步全站深浅配色与 Canvas 拓扑',
        meta: 'THEME',
        keywords: 'theme dark light 深色 浅色 主题 切换 夜间 日间',
        run: function () {
          triggerThemeToggle();
        }
      },
      {
        kind: 'action',
        group: '快捷指令',
        title: fxEnabled ? '关闭背景科技动效 (FX: OFF)' : '开启背景科技动效 (FX: ON)',
        sub: '切换 Canvas 节点流动、卡片聚光灯与滚动揭幕',
        meta: fxEnabled ? 'ON' : 'OFF',
        keywords: 'fx motion canvas animation 动效 动画 开关 节能 静帧',
        run: function () {
          var next = !fxEnabled;
          writeStoredFx(next ? 'on' : 'off');
          applyFxState(next);
        }
      },
      {
        kind: 'action',
        group: '快捷跳转',
        title: '跳转到：图解专栏',
        sub: '查看全部手绘图解长文',
        meta: '#visual',
        keywords: 'visual story 图解 手绘 专栏',
        href: '#visual-stories'
      },
      {
        kind: 'action',
        group: '快捷跳转',
        title: '跳转到：全部公开记录',
        sub: '按 AI 工程 / 后端与存档筛选全部公开文章',
        meta: '#index',
        keywords: 'all index writing 全部 记录 文章 筛选',
        href: '#writing-index'
      },
      {
        kind: 'action',
        group: '快捷跳转',
        title: '按年份归档',
        sub: '浏览全部年份公开文章目录',
        meta: 'ARCHIVES',
        keywords: 'archives 归档 年份 历史',
        href: findArchivesHref()
      },
      {
        kind: 'action',
        group: '快捷跳转',
        title: '开源仓库：Barry04/ai-skill-repository',
        sub: 'GitHub 开源可复用 AI Skill 工程仓库',
        meta: 'GITHUB ↗',
        keywords: 'github oss open source skill repo 开源 仓库',
        href: 'https://github.com/Barry04/ai-skill-repository',
        external: true
      }
    ];
  }

  function isSubsequence(needle, haystack) {
    var ni = 0;
    for (var hi = 0; hi < haystack.length && ni < needle.length; hi++) {
      if (haystack.charAt(hi) === needle.charAt(ni)) ni += 1;
    }
    return ni === needle.length;
  }

  function scoreItem(item, tokens, fullQuery) {
    var title = String(item.title || '').toLowerCase();
    var meta = String(item.meta || '').toLowerCase();
    var sub = String(item.sub || '').toLowerCase();
    var keywords = String(item.keywords || '').toLowerCase();
    var combined = title + ' ' + sub + ' ' + meta + ' ' + keywords;

    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i];
      if (combined.indexOf(tok) === -1 && !isSubsequence(tok, title)) {
        return -1;
      }
    }

    var score = 10;
    if (title.indexOf(fullQuery) === 0) score += 80;
    else if (title.indexOf(fullQuery) !== -1) score += 50;
    else if (combined.indexOf(fullQuery) !== -1) score += 25;

    if (item.kind === 'article') score += 5;
    return score;
  }

  function buildCmdItems(query) {
    var trimmed = String(query || '').trim().toLowerCase();
    var articleItems = [];
    for (var i = 0; i < cmdState.articles.length; i++) {
      var art = cmdState.articles[i];
      if (!art || !art.title || !art.url) continue;
      articleItems.push({
        kind: 'article',
        group: '公开文章',
        title: String(art.title),
        sub: [art.tag || '', art.summary || ''].filter(Boolean).join(' · '),
        meta: String(art.date || ''),
        keywords: String(art.tag || '') + ' ' + String(art.summary || '') + ' ' + String(art.date || ''),
        href: String(art.url)
      });
    }

    var allItems = articleItems.concat(getCmdActions());
    if (!trimmed) return allItems;

    var tokens = trimmed.split(/\s+/).filter(Boolean);
    var scored = [];
    for (var j = 0; j < allItems.length; j++) {
      var s = scoreItem(allItems[j], tokens, trimmed);
      if (s > 0) scored.push({ item: allItems[j], score: s, order: j });
    }

    scored.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.order - b.order;
    });

    var results = [];
    for (var k = 0; k < scored.length; k++) {
      results.push(scored[k].item);
    }
    return results;
  }

  function syncCmdSelection(scrollIntoView) {
    if (!cmdState.list) return;
    var buttons = cmdState.list.querySelectorAll('.home-cmd__item');
    for (var i = 0; i < buttons.length; i++) {
      var selected = i === cmdState.selectedIndex;
      buttons[i].setAttribute('aria-selected', selected ? 'true' : 'false');
      if (selected && scrollIntoView && typeof buttons[i].scrollIntoView === 'function') {
        buttons[i].scrollIntoView({ block: 'nearest' });
      }
    }
  }

  function closeCmdModal(restoreFocus) {
    if (!cmdState.modal || !cmdState.isOpen) return;
    cmdState.isOpen = false;
    cmdState.modal.hidden = true;
    body.classList.remove('is-cmd-open');

    if (restoreFocus && cmdState.lastFocused && typeof cmdState.lastFocused.focus === 'function') {
      try {
        cmdState.lastFocused.focus();
      } catch (e) {}
    }
    cmdState.lastFocused = null;
  }

  function executeCmdItem(item) {
    if (!item) return;
    closeCmdModal(false);
    if (typeof item.run === 'function') {
      item.run();
      return;
    }
    if (item.href) {
      if (item.href.charAt(0) === '#') {
        var target = document.querySelector(item.href);
        if (target && typeof target.scrollIntoView === 'function') {
          target.scrollIntoView({ behavior: fxEnabled ? 'smooth' : 'auto' });
        } else {
          window.location.hash = item.href;
        }
      } else if (item.external) {
        window.open(item.href, '_blank', 'noopener,noreferrer');
      } else {
        window.location.href = item.href;
      }
    }
  }

  function renderCmdList(query) {
    if (!cmdState.list) return;
    var items = buildCmdItems(query);
    cmdState.filtered = items;
    cmdState.selectedIndex = 0;

    while (cmdState.list.firstChild) {
      cmdState.list.removeChild(cmdState.list.firstChild);
    }

    if (!items.length) {
      var empty = document.createElement('div');
      empty.className = 'home-cmd__empty';
      empty.textContent = '未找到匹配的文章或指令，换个关键词试试。';
      cmdState.list.appendChild(empty);
      return;
    }

    var lastGroup = '';
    for (var i = 0; i < items.length; i++) {
      (function (item, idx) {
        if (item.group && item.group !== lastGroup) {
          lastGroup = item.group;
          var heading = document.createElement('div');
          heading.className = 'home-cmd__group';
          heading.textContent = item.group;
          cmdState.list.appendChild(heading);
        }

        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'home-cmd__item';
        btn.setAttribute('role', 'option');
        btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
        btn.setAttribute('data-cmd-idx', String(idx));

        var main = document.createElement('span');
        main.className = 'home-cmd__item-main';

        var title = document.createElement('span');
        title.className = 'home-cmd__item-title';
        title.textContent = item.title;
        main.appendChild(title);

        if (item.sub) {
          var sub = document.createElement('span');
          sub.className = 'home-cmd__item-sub';
          sub.textContent = item.sub;
          main.appendChild(sub);
        }

        btn.appendChild(main);

        if (item.meta) {
          var meta = document.createElement('span');
          meta.className = 'home-cmd__item-meta';
          meta.textContent = item.meta;
          btn.appendChild(meta);
        }

        btn.addEventListener('pointerenter', function (e) {
          if (e.pointerType === 'touch') return;
          if (cmdState.selectedIndex !== idx) {
            cmdState.selectedIndex = idx;
            syncCmdSelection(false);
          }
        });

        btn.addEventListener('click', function () {
          executeCmdItem(item);
        });

        cmdState.list.appendChild(btn);
      })(items[i], i);
    }
  }

  function openCmdModal() {
    if (!cmdState.modal) return;
    if (cmdState.isOpen) return;
    cmdState.lastFocused = document.activeElement;
    cmdState.isOpen = true;
    cmdState.modal.hidden = false;
    body.classList.add('is-cmd-open');

    if (cmdState.input) {
      cmdState.input.value = '';
    }
    renderCmdList('');

    if (cmdState.input && typeof cmdState.input.focus === 'function') {
      window.setTimeout(function () {
        if (cmdState.isOpen && cmdState.input) cmdState.input.focus();
      }, 0);
    }
  }

  function isEditableElement(el) {
    if (!el) return false;
    var tag = el.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    return Boolean(el.isContentEditable);
  }

  function initCommandPalette() {
    if (!cmdState.modal) return;
    cmdState.input = cmdState.modal.querySelector('[data-home-cmd-input]');
    cmdState.list = cmdState.modal.querySelector('[data-home-cmd-list]');
    cmdState.articles = parseCmdArticles();

    var openers = document.querySelectorAll('[data-home-cmd-open]');
    for (var i = 0; i < openers.length; i++) {
      openers[i].addEventListener('click', function () {
        openCmdModal();
      });
    }

    var closers = cmdState.modal.querySelectorAll('[data-home-cmd-close]');
    for (var j = 0; j < closers.length; j++) {
      closers[j].addEventListener('click', function () {
        closeCmdModal(true);
      });
    }

    if (cmdState.input) {
      cmdState.input.addEventListener('input', function () {
        renderCmdList(cmdState.input.value);
      });
    }

    document.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        if (cmdState.isOpen) {
          e.preventDefault();
          closeCmdModal(true);
          return;
        }
        if (!isEditableElement(document.activeElement)) {
          e.preventDefault();
          openCmdModal();
        }
        return;
      }

      if (!cmdState.isOpen) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        closeCmdModal(true);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (cmdState.filtered.length) {
          cmdState.selectedIndex = (cmdState.selectedIndex + 1) % cmdState.filtered.length;
          syncCmdSelection(true);
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (cmdState.filtered.length) {
          cmdState.selectedIndex = (cmdState.selectedIndex - 1 + cmdState.filtered.length) % cmdState.filtered.length;
          syncCmdSelection(true);
        }
      } else if (e.key === 'Enter') {
        if (cmdState.filtered.length) {
          e.preventDefault();
          executeCmdItem(cmdState.filtered[cmdState.selectedIndex]);
        }
      }
    });
  }

  /* =========================================================================
   * 8. Hero 统计数值平滑递增 ([data-home-count]，无 JS 时保持原真实数值)
   * ======================================================================= */
  var countElements = document.querySelectorAll('[data-home-count]');
  var activeCountJobs = [];

  function finishCounters() {
    for (var i = 0; i < activeCountJobs.length; i++) {
      var job = activeCountJobs[i];
      if (job.rafId !== null) {
        window.cancelAnimationFrame(job.rafId);
        job.rafId = null;
      }
      job.el.textContent = job.originalText;
    }
    activeCountJobs = [];
  }

  function initCounters() {
    if (!countElements.length || !fxEnabled) return;

    for (var i = 0; i < countElements.length; i++) {
      (function (el) {
        var originalText = el.textContent;
        var match = originalText.match(/^([^0-9]*)(\d+)(.*)$/);
        if (!match) return;

        var prefix = match[1];
        var target = parseInt(match[2], 10);
        var suffix = match[3];
        if (!isFinite(target) || target <= 1) return;

        var job = {
          el: el,
          originalText: originalText,
          rafId: null
        };
        activeCountJobs.push(job);

        var duration = 680;
        var startTime = 0;

        function step(now) {
          if (!fxEnabled) {
            el.textContent = originalText;
            job.rafId = null;
            return;
          }
          if (!startTime) startTime = now;
          var progress = Math.min(1, (now - startTime) / duration);
          var eased = 1 - Math.pow(1 - progress, 3);
          var current = Math.max(1, Math.round(target * eased));
          el.textContent = prefix + current + suffix;

          if (progress < 1) {
            job.rafId = window.requestAnimationFrame(step);
          } else {
            el.textContent = originalText;
            job.rafId = null;
          }
        }

        job.rafId = window.requestAnimationFrame(step);
      })(countElements[i]);
    }
  }

  /* =========================================================================
   * 9. 动效开关与无障碍偏好同步 ([data-home-motion-toggle])
   * ======================================================================= */
  var toggleBtn = document.querySelector('[data-home-motion-toggle]');

  function applyFxState(nextEnabled) {
    fxEnabled = Boolean(nextEnabled);
    body.setAttribute('data-home-fx', fxEnabled ? 'on' : 'off');

    if (toggleBtn) {
      toggleBtn.hidden = false;
      toggleBtn.setAttribute('aria-pressed', fxEnabled ? 'true' : 'false');
      toggleBtn.textContent = fxEnabled ? 'FX: ON' : 'FX: OFF';
    }

    if (!fxEnabled) {
      canvasState.pointer.active = false;
      clearSpotlights();
      revealAll();
      finishCounters();
    }

    syncCanvasPlayback();
  }

  function initMotionToggle() {
    if (toggleBtn) {
      toggleBtn.addEventListener('click', function () {
        var next = !fxEnabled;
        writeStoredFx(next ? 'on' : 'off');
        applyFxState(next);
      });
    }

    if (reducedQuery) {
      var onReducedChange = function () {
        if (reducedQuery.matches) {
          applyFxState(false);
        } else if (readStoredFx() !== 'off') {
          applyFxState(true);
        }
      };
      if (reducedQuery.addEventListener) {
        reducedQuery.addEventListener('change', onReducedChange);
      } else if (reducedQuery.addListener) {
        reducedQuery.addListener(onReducedChange);
      }
    }
  }

  /* =========================================================================
   * 启动入口
   * ======================================================================= */
  initCanvas();
  initSpotlights();
  initThemeChips();
  initTerminalTabs();
  initIndexFilter();
  initCommandPalette();
  initMotionToggle();
  applyFxState(fxEnabled);
  initReveal();
  initCounters();
})();
