# Qicheng 6.1 第三阶段交接

本地分支 `dev/6.1`，从第二阶段检查点 `79c06af` 接续，正式基线为 6.0.2 的 `ce65a4d`。运行包仍为 6.0.2。第三阶段检查点标题为 `feat(6.1): refine visual design and animate celestial atlas`。

## 视觉与组件

- 首页、学习中心首页和数据看板保有完整星图。首页将前景可读性优先的背景遮罩与右侧天文构图结合，沿用倒计时、阶段目标、今日备考和快捷入口。
- 管理页采用语义表面、静态浅纹、紧凑路径栏及统一分组。普通练习把分散的题库卡片整理为带状态的内嵌列表，倒计时使用共享开关。题库、文件及文件夹、简历、文稿、阅读和答题记录延续第二阶段的列表和真实路由。规划在学习阶段和里程碑组内使用共用外框与分隔线。备份比较通过表面区分本机与导入两栏。
- 在常规平板上，面包屑的历史返回和上一级以图标显示，当前页保有优先宽度。修正文档语言标记，保持分段键盘操作后的焦点。第三阶段仍使用已有导航映射和备份确认逻辑。
- 外观设置使用两组共享列表。通过 `qcRow({title,control})` 安放主题和语言分段控件，整行开关控制低性能和纯色背景。Gallery 增加同一控件行范例。分段底板在首次挂载或缩放时就位，用户切换选项时滑动。

## 星图与本机外观

`js/celestial-atlas.js` 的十条椭圆轨道与 24 个星体共享同一套投影。相位和周期确定位置，轨道投影的深度轻调尺寸与亮度，少量星体附有低幅度闪烁。原静态星云仅在首次进入深色展示页时生成，随后复用同一 Canvas。星轨和星体沿用同一 SVG 平面，镜头旋转、缩放与页面取景使用独立 CSS 层，鼠标视差与星体共享一个动画调度。彗星使用独立、不接收操作的图层，每次动态首页经过约 20–45 秒才出现一颗。它随轨迹、拖尾和淡入淡出运行约两秒。

`js/celestial-motion.js` 按页面、可见性、设备和系统媒体偏好决定是否运行。管理页保持静态，答题、专注与主要编辑页停用装饰。后台、兼容、减少动态和自动低资源降级都停止星体循环。打开纯色时拆下星图渲染树并停止工作，关闭时可以复用已绘图层。动态渲染约每秒 30 次取样，最多一个待执行的星图帧，无彗星间隔定时器。CSS 盒高由画布比例计算，兼容不支持 `aspect-ratio` 的浏览器。

| 低性能 | 纯色背景 | 展示页效果 |
| --- | --- | --- |
| 关 | 关 | 动态星图和普通界面过渡 |
| 开 | 关 | 静态星图，减少非必要界面动效 |
| 关 | 开 | 纯色背景，保留允许的界面过渡 |
| 开 | 开 | 纯色背景，减少非必要界面动效 |

外观开关即时应用，保存到当前地址的 `localStorage` 键 `qicheng-appearance61`。老 `qicheng-celestial-motion=paused` 作为低性能偏好的缺省来源。第一次显式保存两项偏好会以当前选择为准。保存失败时开关和画面回退，有就近提示。两项设备偏好不进入工作区数据库或备份。主题、语言及浏览器运行模式沿用各自的持久化路径。

## 实际使用的设计 Skills

| Skill | 实际应用 |
| --- | --- |
| qicheng-ui | 对照原尺寸截图、现有主题、组件、离线要求和路径规范，先用独立 Gallery 确认布局 |
| Apple Design | 读取主机 SKILL 的层级、控件反馈、运动锚点与减少动态章节，应用于整行开关、短响应和动效降级 |
| Frontend Design | 让天文图册成为首页的主要视觉，删除设置和管理区重复的装饰层级，沿用暖金和琥珀主题 |
| UI UX Pro Max | 运行本地 UX 关键词查询，核对焦点、减少动态、分组及窄容器操作，保留已有设计变量 |
| Web Design Guidelines | 核对标签、键盘焦点、动效、原生控件和长文本布局。[规则原文](https://raw.githubusercontent.com/vercel-labs/web-interface-guidelines/main/command.md) |
| Refero Design | 采用项目现有页面与前两阶段 Gallery 作为视觉基线，读取本地动效指南，检查插入和切换反馈 |

## 浏览器截图与动态证据

以 Windows Edge 新上下文和独立本地端口运行，使用合成资料。检查了 1440×950 桌面、1280×800 笔记本、1024×768 和 820×1180 常规平板模拟视口，复审后减弱管理页星图、对齐设置控件、扩大平板路径显示空间。

| 页面 | 证据 |
| --- | --- |
| 首页 | [浅色](design/phase-3/home-light.png) · [深色](design/phase-3/home-dark.png) · [浅纯色](design/phase-3/home-solid-light.png) · [深纯色](design/phase-3/home-solid-dark.png) · [有规划和倒计时](design/phase-3/home-with-plan.png) |
| 学习 | [练习中心笔记本](design/phase-3/practice-laptop.png) · [题库列表](design/phase-3/banks-list.png) · [题库详情](design/phase-3/banks-detail.png) · [英文深色题库平板](design/phase-3/banks-tablet-dark.png) · [答题记录](design/phase-3/history.png) · [阅读中心](design/phase-3/reading.png) · [学习规划](design/phase-3/planning.png) |
| 资料 | [文件管理](design/phase-3/files.png) · [文件夹内容](design/phase-3/files-detail.png) · [文件平板](design/phase-3/files-tablet.png) · [文稿列表](design/phase-3/introductions.png) · [文稿详情](design/phase-3/introduction-detail.png) · [简历管理](design/phase-3/resumes.png) |
| 外观和恢复 | [浅色设置](design/phase-3/appearance-light.png) · [英文深色设置](design/phase-3/appearance-dark-en.png) · [英文深色设置平板](design/phase-3/appearance-tablet.png) · [备份差异比较](design/phase-3/backup-comparison.png) · [UI Gallery](design/phase-3/gallery.png) |
| 动态 | [首页帧 0](design/phase-3/home-light.png) · [约 3 秒](design/phase-3/home-frame-03s.png) · [约 6 秒](design/phase-3/home-frame-06s.png) · 彗星 [出现](design/phase-3/comet-01.png)、[滑行](design/phase-3/comet-02.png)、[最亮](design/phase-3/comet-03.png)、[后段](design/phase-3/comet-04.png) · [可复现测试数据](design/phase-3/motion-report.json) |

动态验收通过 Edge 158 的真实浏览器时钟采样。椭圆方程的最大归一化误差约为 0.000164。彗星连续四帧不透明度为 0.232、0.727、0.699、0.174，飞行后从画面隐藏。显示状态、减少动态及模式切换下，暂停期间星体坐标不变，星图运行时待执行帧峰值为一个。一次采样的调度回调平均约 0.07 ms、最慢约 1.8 ms，统计包含没有达到绘制间隔的回调，仅代表此机的 JavaScript 回调耗时。浏览器后台事件和低资源设备信号通过测试模拟。

## 测试与交付范围

按顺序通过 `npm run package`、`npm run check`、`npm test`。最终缓存清单有 205 项资源，修订号 `843b3e264a0a`。Node 测试 376 项通过，0 失败、0 跳过。

| Windows Edge 用例 | 结果 |
| --- | --- |
| `celestial60-browser.mjs` | 6 组通过。覆盖独立公转、镜头、真实彗星、视差、四种组合、即时切换、持久化、存储失败回退、老偏好、自动降级、兼容启动及中英文 |
| `foundation61-browser.mjs`、`foundation61-app-browser.mjs` | Gallery 20 组、应用 7 组通过，包括键盘、两主题、减少动态、对话框回退、显式保存、打包 HTML 与离线重载 |
| `navigation61-browser.mjs`、`safety61-browser.mjs` | 导航 8 组、备份比较 5 组通过。含旧路由、历史与父级、答题草稿、文件原件、预览选择、并发阻断和损坏备份保护 |
| `planning60-browser.mjs`、`training60-browser.mjs` | 规划 6 组及专项训练回归通过，包含首页倒计时、规划关联、离线冷启动及答题草稿重载 |
| `intro-font541-browser.mjs` | 6 组通过，包含字号键盘、真实鼠标拖动、设备持久化、减少动态与模拟常规平板触控 |
| `files54-browser.mjs --desktop-tablet`、`resume-scores54-browser.mjs`、`learning61-browser.mjs` | 文件 3 组、简历和成绩 5 组、阅读与文稿 3 组通过。含原件字节、文件夹链路、版本克隆、书目深链接和文稿计时 |

历史 `browser-compat602.mjs` 的桌面启动、恢复和校验检查通过到保护快照，完整旧脚本的离线恢复段未取到结果。最终包离线冷启动及独立 HTML 用以上两个定向套件完成。版本标记与完整发布矩阵留给第四阶段。

## 第四阶段重点

- 在真实 Safari 14 与实体普通平板复测 SVG 和 Canvas 的静态降级、路径控件、设置持久化和离线更新。
- 统一运行同地址升级、多窗口保存和资源校验矩阵。确认用户仍可稍后更新、主动下载并选择保存后更新。
- 本阶段验证了目标视口和当前 Edge 兼容启动。不同设备的 GPU 合成成本和实体触控延迟仍待实测。手机专项和 iPad mini 专项保持在 6.1 验收范围之外。
