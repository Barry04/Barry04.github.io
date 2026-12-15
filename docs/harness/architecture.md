# 架构

- `_config.yml`：站点名 Barry、域 https://suncy.me、白名单插件
- `_layouts/default.html`：顶栏、正文、文章页 utterances
  - 文章页正文包在 `.article-layout` > `.article-body` 里。Liquid 先数一遍渲染后的 `<h2>`：
    ≥3 节时给 `<main>` 加 `site-main--article-toc`，并把目录渲染成 `<details class="article-toc">`
  - 目录在 ≥1080px 由 `style.scss` 变成右侧常驻栏（`position: sticky`），窄屏退回正文上方的可折叠块；
    折叠状态与当前章节高亮由 `theme.js` 管（`matchMedia('(min-width: 1080px)')` 断点必须与 CSS 一致）
- `_includes/home.html`：首屏为站名、搜索、文章与图解入口和三个可切换的科幻场景。下方 `#bento-hub` 以 12 列网格展示最新发布、作者介绍和最近更新、次新精选、开源项目、快捷入口、推荐阅读、图解专栏和全部记录。全局搜索面板只接收 `#home-cmd-data` 中的公开文章，完整索引仍来自 `README.md`。
  - **"最近精选"与"图解专栏"均为自动收集**：扫描路径形如 `YYYY/slug.md` 且未标记 `unlisted: true` 的公开页面，按 front matter 的 `date` 倒序取最新两篇分别渲染到 Bento Row 1 主位（`lead_article`）与 Row 2 次位（`second_article`），取带 `image` 的前 `home_visual_limit`（当前 4）篇进"图解专栏"。发新文章只需写好 front matter，这里不用改
  - **私人内容隔离机制**：带 `unlisted: true` 的文章（如个人面试资料）由首页收集逻辑、`article_count` 与 `#home-cmd-data` 自动过滤，`_layouts/default.html` 对其输出 `<meta name="robots" content="noindex, nofollow">` 并强制关闭 utterances 评论；独立静态阅读器目录（如 `agent-interview/`）亦不挂载到顶栏、首页或归档页，仅保留原 URL 供个人直达（`agent-interview/index.html` 同样注入 `noindex, nofollow`，并由 `tools/sync-agent-interview.mjs` 幂等维持）
  - 文章无 `image` 时 Bento 精选卡片自动降级为 `.bento-tile--text` 并渲染精密蓝图页眉带（`.bento-schematic`），角标改为元信息行内 `.home-badge`
  - 改动前请注意：`README.md` 里**不要**再放首页卡片，那会和这里重复（历史上 `.home-bento` 就是这样的残留）
- `assets/css/home.scss` 只在首页加载。未保存主题偏好时，`_layouts/default.html` 为首页预设深色，其他页跟随系统。已有的手动选择优先。流光金属、顶栏、文章区和页脚同步切换配色。≤820px 时主图与文字上下排列。保持 GitHub Pages SassC 兼容。
- `assets/js/home.js`：仅首页加载，处理卡片聚光、滚动揭幕、作者介绍选项卡、文章筛选、⌘K / Ctrl+K 搜索与键盘导航。动效开关保存在 `barry-home-fx`，根据系统减少动态效果偏好设置初始状态。
- `assets/js/home-scene.js` 仅首页加载。流光金属用 WebGL 实时绘制三叶结，三颗光点以不同速度随机穿梭，和金属共用深度缓冲，光带及背景粒子使用同一时钟。三叶结每转 120° 回到等价姿态，粒子在深度边界淡出再出现。可拖动并惯性旋转，点击或按回车加速，暂停时仍可手动转动。无 WebGL 时显示 `resources/alloy.webp`。未来城市和仿生蝶翼采用 `resources/city.webp` 与 `resources/wings.webp`。三个场景共享 Canvas 粒子层，响应动效开关、页面可见性和首屏是否在视口内。
- `assets/css/style.scss`、`assets/js/theme.js`：全站基础样式、文章目录与深浅色切换；已对齐首页双主题「电光蓝 × 钛银未来实验室」配色（浅色 `#f4f7fc` / `#2563eb` / `#0891b2` / `#4f46e5`，深色 `#050811` / `#60a5fa` / `#38bdf8` / `#818cf8`），含代码高亮、`.diagram-sumsec` 深浅色图解与 utterances 主题同步
- 图解文章在 front matter 设 `reading_style: story`，仅该页加载 `assets/css/story.scss`（四色语义板同样对齐电光蓝双主题）与 `assets/js/story.js`。`_includes/story/diagram.html` 提供 lifecycle / scope / feedback 三类图解；手机纵向重排、无 JS 完整可读。动画只在图解可见且页面前台时运行，支持手动暂停和系统减少动态效果。
- `_data/story_diagrams.yml` 保存各篇定制图解，`_includes/story/graphic.html` 按 key 渲染 `flow`（顺序）、`compare`（并列）、`layers`（分层）或 `branch`（条件分支）。对照和分层不画顺序流线，分支保留条件，不把备选结果串成固定流程。
- 注意：`.home-*` 首页类名由 `home.scss` 独占，`style.scss` 里不要重复定义首页组件样式，避免与 `home.scss` 冲突或影响文章页与图解页
- `README.md`：首页时间轴
- `YYYY/*.md`：文章；`resources/`：关于、归档、头像
- `CNAME`：`suncy.me`

插件只准：`jekyll-optional-front-matter`、`jekyll-readme-index`、`jekyll-titles-from-headings`、`jekyll-redirect-from`。
