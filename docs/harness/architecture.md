# 架构

- `_config.yml`：站点名 Barry、域 https://suncy.me、白名单插件
- `_layouts/default.html`：顶栏、正文、文章页 utterances
  - 文章页正文包在 `.article-layout` > `.article-body` 里。Liquid 先数一遍渲染后的 `<h2>`：
    ≥3 节时给 `<main>` 加 `site-main--article-toc`，并把目录渲染成 `<details class="article-toc">`
  - 目录在 ≥1080px 由 `style.scss` 变成右侧常驻栏（`position: sticky`），窄屏退回正文上方的可折叠块；
    折叠状态与当前章节高亮由 `theme.js` 管（`matchMedia('(min-width: 1080px)')` 断点必须与 CSS 一致）
- `_includes/home.html`：首页 Hero + 作者/最新发布聚焦卡（`.home-spotlight`）、`01 最近在写`、`02 图解专栏`、`03 全部记录` 与粘性侧栏（开源项目、阅读路径、快捷入口）；完整索引仍来自 `README.md`
  - **"最近在写"与"图解专栏"均为自动收集**：扫描路径形如 `YYYY/slug.md` 的页面，按 front matter 的 `date` 倒序取最新 `home_featured_limit`（当前 2）篇进"最近在写"，取带 `image` 的前 `home_visual_limit`（当前 4）篇进"图解专栏"。发新文章只需写好 front matter，这里不用改
  - 文章无 `image` 时最近卡片加 `.home-recent-card--text`（纯文字 + 顶部强调条），角标改为元信息行内 `.home-badge`
  - 改动前请注意：`README.md` 里**不要**再放首页卡片，那会和这里重复（历史上 `.home-bento` 就是这样的残留）
- `assets/css/home.scss`：只在首页加载的设计系统样式（编辑刊物 × 现代工程师工作室风格），全部作用域在 `.page-home` 下，适配深浅色与移动端；含首页克制氛围背景（`.home-backdrop` 柔光 `.home-backdrop__glow` + 微点阵 `.home-backdrop__dots`，纯 CSS 无 Canvas 脚本）
- `assets/css/style.scss`、`assets/js/theme.js`：全站基础样式、文章目录与深浅色切换
- 图解文章在 front matter 设 `reading_style: story`，仅该页加载 `assets/css/story.scss` 与 `assets/js/story.js`。`_includes/story/diagram.html` 提供 lifecycle / scope / feedback 三类图解；手机纵向重排、无 JS 完整可读。动画只在图解可见且页面前台时运行，支持手动暂停和系统减少动态效果。
- `_data/story_diagrams.yml` 保存各篇定制图解，`_includes/story/graphic.html` 按 key 渲染 `flow`（顺序）、`compare`（并列）、`layers`（分层）或 `branch`（条件分支）。对照和分层不画顺序流线，分支保留条件，不把备选结果串成固定流程。
- 注意：`.home-*` 首页类名由 `home.scss` 独占，`style.scss` 里不要重复定义首页组件样式，避免与 `home.scss` 冲突或影响文章页与图解页
- `README.md`：首页时间轴
- `YYYY/*.md`：文章；`resources/`：关于、归档、头像
- `CNAME`：`suncy.me`

插件只准：`jekyll-optional-front-matter`、`jekyll-readme-index`、`jekyll-titles-from-headings`、`jekyll-redirect-from`。
