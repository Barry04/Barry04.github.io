# 架构

- `_config.yml`：站点名 Barry、域 https://suncy.me、白名单插件
- `_layouts/default.html`：顶栏、正文、文章页 utterances
  - 文章页正文包在 `.article-layout` > `.article-body` 里。Liquid 先数一遍渲染后的 `<h2>`：
    ≥3 节时给 `<main>` 加 `site-main--article-toc`，并把目录渲染成 `<details class="article-toc">`
  - 目录在 ≥1080px 由 `style.scss` 变成右侧常驻栏（`position: sticky`），窄屏退回正文上方的可折叠块；
    折叠状态与当前章节高亮由 `theme.js` 管（`matchMedia('(min-width: 1080px)')` 断点必须与 CSS 一致）
- `_includes/home.html`：居中沉浸首屏 Hero（含居中玻璃搜索指令盒 `.home-hero__cmdbox`、快捷芯片与指标胶囊条）+ 全宽 12 列不对称 Bento 科技中枢（`#bento-hub`：Row 1 最新发布大图卡 + 交互式 Engineer Terminal 身份中枢 `whoami/stack/workflow` Tab 与 `CTX→AGT→VRF→SKL` 拓扑微图；Row 2 次新精选卡 + 电光蓝开源 Skill 磁贴 + 实验室快捷入口；Row 3 横向 3 步阅读路径流水线；Row 4 `02 图解专栏`；Row 5 可前端筛选的 `03 全部记录`）+ `⌘K` 全局快捷指令面板（`#home-cmd-data` 仅注入公开文章 JSON）；完整索引仍来自 `README.md`
  - **"最近精选"与"图解专栏"均为自动收集**：扫描路径形如 `YYYY/slug.md` 且未标记 `unlisted: true` 的公开页面，按 front matter 的 `date` 倒序取最新两篇分别渲染到 Bento Row 1 主位（`lead_article`）与 Row 2 次位（`second_article`），取带 `image` 的前 `home_visual_limit`（当前 4）篇进"图解专栏"。发新文章只需写好 front matter，这里不用改
  - **私人内容隔离机制**：带 `unlisted: true` 的文章（如个人面试资料）由首页收集逻辑、`article_count` 与 `#home-cmd-data` 自动过滤，`_layouts/default.html` 对其输出 `<meta name="robots" content="noindex, nofollow">` 并强制关闭 utterances 评论；独立静态阅读器目录（如 `agent-interview/`）亦不挂载到顶栏、首页或归档页，仅保留原 URL 供个人直达（`agent-interview/index.html` 同样注入 `noindex, nofollow`，并由 `tools/sync-agent-interview.mjs` 幂等维持）
  - 文章无 `image` 时 Bento 精选卡片自动降级为 `.bento-tile--text` 并渲染精密蓝图页眉带（`.bento-schematic`），角标改为元信息行内 `.home-badge`
  - 改动前请注意：`README.md` 里**不要**再放首页卡片，那会和这里重复（历史上 `.home-bento` 就是这样的残留）
- `assets/css/home.scss`：只在首页加载的双主题「电光蓝 × 钛银未来实验室」样式（浅色冷银钛白 + 电光蓝 `#2563eb` / 冰青 `#0891b2` / 极光靛 `#4f46e5`；深色深空曜石蓝黑 `#050811` + 电光天蓝 `#60a5fa`），全部作用域在 `.page-home` 与 `[data-theme="dark"] .page-home` 下，严格兼容 GitHub Pages SassC（`#{'clamp(...)'}`、`#{'16 / 9'}`、标准 `rgba()`）；含首页分层氛围背景（`.home-backdrop`：`__aurora` 极光 + `__grid` 坐标网格 + `__beam` 扫描光带 + `__canvas` 节点拓扑画布）、12 列全断点响应式 Bento 网格、卡片鼠标追踪聚光、交互浮现四角刻度、同组列表焦点压暗与 `⌘K` 毛玻璃弹窗样式
- `assets/js/home.js`：仅在首页（`page_is_home`）由 `_layouts/default.html` 以 `defer` 加载；实现电光蓝双主题 Canvas 节点拓扑（`MutationObserver` 监听 `data-theme` 实时换色、`visibilitychange` 后台停帧）、非触控卡片聚光灯（`[data-home-spotlight]`）、滚动错峰揭幕（`[data-home-reveal]`，无 JS 默认可见）、终端 Tab 切换（`[data-term-tab]`）、全部记录前端筛选（`[data-index-filter]`）、Hero 主题切换芯片（`[data-home-theme-chip]`）、`⌘K` 快捷指令面板实时检索与键盘导航（`[data-home-cmd-open]` / `[data-home-cmd-modal]`），以及 `FX: ON/OFF` 开关（`localStorage('barry-home-fx')`）与 `prefers-reduced-motion: reduce` 静止降级
- `assets/css/style.scss`、`assets/js/theme.js`：全站基础样式、文章目录与深浅色切换；已对齐首页双主题「电光蓝 × 钛银未来实验室」配色（浅色 `#f4f7fc` / `#2563eb` / `#0891b2` / `#4f46e5`，深色 `#050811` / `#60a5fa` / `#38bdf8` / `#818cf8`），含代码高亮、`.diagram-sumsec` 深浅色图解与 utterances 主题同步
- 图解文章在 front matter 设 `reading_style: story`，仅该页加载 `assets/css/story.scss`（四色语义板同样对齐电光蓝双主题）与 `assets/js/story.js`。`_includes/story/diagram.html` 提供 lifecycle / scope / feedback 三类图解；手机纵向重排、无 JS 完整可读。动画只在图解可见且页面前台时运行，支持手动暂停和系统减少动态效果。
- `_data/story_diagrams.yml` 保存各篇定制图解，`_includes/story/graphic.html` 按 key 渲染 `flow`（顺序）、`compare`（并列）、`layers`（分层）或 `branch`（条件分支）。对照和分层不画顺序流线，分支保留条件，不把备选结果串成固定流程。
- 注意：`.home-*` 首页类名由 `home.scss` 独占，`style.scss` 里不要重复定义首页组件样式，避免与 `home.scss` 冲突或影响文章页与图解页
- `README.md`：首页时间轴
- `YYYY/*.md`：文章；`resources/`：关于、归档、头像
- `CNAME`：`suncy.me`

插件只准：`jekyll-optional-front-matter`、`jekyll-readme-index`、`jekyll-titles-from-headings`、`jekyll-redirect-from`。
