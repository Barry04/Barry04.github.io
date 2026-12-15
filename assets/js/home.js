(function () {
  'use strict';

  var root = document.documentElement;
  var body = document.body;
  if (!body || !body.classList.contains('page-home')) return;

  var FX_STORAGE_KEY = 'barry-home-fx';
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
  var fxEnabled = storedFx !== 'off' && !prefersReducedMotion();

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
   * 5. 作者介绍选项卡 ([data-term-tab] / [data-term-panel])
   * ======================================================================= */
  function initAuthorTabs() {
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
        title: isDarkTheme() ? '切换为浅色主题' : '切换为深色主题',
        sub: '切换文章与卡片的深浅配色',
        meta: 'THEME',
        keywords: 'theme dark light 深色 浅色 主题 切换 夜间 日间',
        run: function () {
          triggerThemeToggle();
        }
      },
      {
        kind: 'action',
        group: '快捷指令',
        title: fxEnabled ? '暂停首页动效' : '开启首页动效',
        sub: '切换流光金属动效、卡片聚光和滚动动画',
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
      toggleBtn.title = fxEnabled ? '暂停动效' : '开启动效';
    }

    if (!fxEnabled) {
      clearSpotlights();
      revealAll();
      finishCounters();
    }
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
  initSpotlights();
  initAuthorTabs();
  initIndexFilter();
  initCommandPalette();
  initMotionToggle();
  applyFxState(fxEnabled);
  initReveal();
  initCounters();
})();
