# 6.1 第一阶段设计报告

日期：2026-11-29。单智能体完成。任务是设计基础与可复用组件，不是业务页面重构。

## 基线与设计选择

原工作区是有未提交修改的 5.5.1-beta，保留未动。独立干净 6.0.2 工程的 `ce65a4d` 经 GitHub 只读 API 核对与远端 main 一致，以其建立 `qicheng-6.1 / dev/6.1`。本地 clone 遇到 Windows MSYS 进程限制后采用文件系统复制完整干净仓库并创建分支；未修改源工程或远端。

设计前查看原尺寸设置页截图。既有版本已有暖金／琥珀操作色，但主题卡片、按钮与 select 混合表达偏好，导航路径较浅。第一阶段保留这些业务页面，通过统一变量别名和图标注册表接续；组件的全局接入留给第二阶段。

设计锁定：启程品牌为主方向；统一圆角分组、内缩细线、44px 控件、系统中文字体与低装饰容器。iOS 设置借鉴整行开关与同组记录，Windows 文件资源管理器借鉴完整祖先路径和收纳；Refero 本地 craft 指导仅用于排版、焦点、图标与动效细节。没有接通 Refero 实时检索，不虚构案例或已查看的系统应用截图。所有主要视觉决策来自用户任务、当前启程截图或实际读取的指导。

普通内容面板不加阴影；暖金／琥珀只承担强调与主要操作，成功绿、危险红。动态仅用于开关滑块和选中底板，减少动态时取消。Gallery 采用固定目录与真实组件样本，不制作营销式大图或新星图。

## 实际读取的技能及落实

| Skill | 实际来源与指导 | 落实 |
| --- | --- | --- |
| apple-design | 主机 `C:/Users/LHM66/.agents/skills/apple-design/SKILL.md`，层级、反馈、字体、减少动态、设计克制 | 控件贴近标签，危险确认安全焦点，短距离动画，减少动态静态反馈；不采用其玻璃材质默认示例 |
| frontend-design | [SKILL](../.agents/skills/frontend-design/SKILL.md) | 系统字体与有层级的字号／权重；统一分组，拒绝卡片套卡片、装饰标签与渐变 |
| ui-ux-pro-max | [SKILL](../.agents/skills/ui-ux-pro-max/SKILL.md)、quick-reference §1–3、pro-rules；实际运行 design-system 及 `keyboard focus modal`、`settings navigation hierarchy` ux 查询 | 采用可见焦点、语义、导航层级与对比要求；生成器首次误匹配专注工具营销页及红绿／网络字体，未持久化，改用明确 ux 查询；不套用其配色／布局／手机检查清单 |
| web-design-guidelines | [SKILL](../.agents/skills/web-design-guidelines/SKILL.md) 与 [2026-11-29 实时规则](https://raw.githubusercontent.com/vercel-labs/web-interface-guidelines/main/command.md) | 检查原生语义、标签、可见焦点、缩放、减少动态、长文本、dialog／menu 键盘路径；修复发现的问题 |
| qicheng-ui | [SKILL](../.agents/skills/qicheng-ui/SKILL.md)、[design-tools](../.agents/skills/qicheng-ui/references/design-tools.md) | 保留本机保存／离线／旧数据；功能与视觉分别验收，项目范围覆盖第三方默认建议 |
| refero-design（补充） | [SKILL](../.agents/skills/refero-design/SKILL.md)、craft-details、icons、typography、motion、visual-workflow 的 QA 指导 | 用本地 craft 核对焦点、图标格与短动效；采用已有品牌和明确用户方向直接实现，未调用实时研究或图像生成 |

五项指定 Skills 均实际可访问并读取，没有缺失项。新增规范与本地技能资源均随当前工程保存，授权见 [素材清单](DESIGN_ASSETS.md)。

## 功能检查

| 检查 | 结果 | 证据 |
| --- | --- | --- |
| package → check | 通过，199资源，revision `bf51bf00781f` | 资源清单与本地构建 |
| Node 现有全量测试 | 363通过，0失败，0跳过 | `tests/generated/foundation61-node.log`（本机生成，不入库）；包括存储、备份、旧数据、路由等既有覆盖 |
| 组件浏览器 | 20通过 | [component-evidence](design/phase-1/component-evidence.json) |
| 应用基础回归 | 7通过 | [app-evidence](design/phase-1/app-evidence.json) |
| 规范相对链接／技能可读性／文件边界 | 73链接通过、5项技能可读、核心文件差异为空 | 交接文件及 Git 差异 |

组件覆盖行点击／Space、状态绑定、异步提交锁、失败回退、disabled、披露、segmented 与 tabs 方向键／Home／End、路径收纳与动态名称、危险 URL 与文本安全、菜单键盘／外部关闭、native 与 fallback dialog、焦点归还／循环、异步确认失败、表单／checkbox／slider、中英文、125% 文字、减少动态、两主题对比与页面溢出。没有外部请求、用户 DB 或 SW 访问。

应用覆盖启动与主要路由、原有图标路径逐项一致、旧按钮颜色别名精确值、输入／失焦／导航不保存、显式保存后重载、原有 dialog helper、完整校验后的 SW 离线重启及打包独立 HTML 启动。

## 视觉检查

实际 Edge 原尺寸截图包含 1440×1000 桌面、1280×800 笔记本、1024×768 常规平板横向、820×1180 常规平板纵向，两主题各一；另有英文放大文字、焦点、菜单和危险弹窗。均为模拟视口，不是实体设备。人工查看两主题桌面和平板、菜单／弹窗及英文样本，检查字号、行距、边界、图标、换行和控件状态。

| 发现 | 修复／复验 |
| --- | --- |
| disabled 通用透明度让隐藏原生 checkbox 透出 | 明确保持原生输入透明，只降低轨道透明度；两主题复验 |
| 极长多层名称使面包屑 flex 子项撑宽 | 链接 min-width:0、祖先宽度上限；12层合成长路径验证无页面溢出 |
| 主题切换截图包含按钮过渡中间帧 | 捕获时完成有限动画；旧页面额外等待原主题交叉淡入完成 |
| 只用负 top 隐藏的 skip link 出现在全页截图中 | 改为裁切隐藏，聚焦时显示；重新生成所有 Gallery 图 |

两主题正文／次要／辅助文字对比最小约5.45:1，主操作文字最小7.63:1，危险按钮6.77:1，控件边界最小4.14:1。完整数值见组件证据，不以 tokens 测量声称已覆盖全部历史页面对比。

截图入口：[浅色桌面](design/phase-1/gallery-desktop-pudding.png)、[深色桌面](design/phase-1/gallery-desktop-obsidian.png)、[平板浅色](design/phase-1/gallery-tablet-landscape-pudding.png)、[平板深色](design/phase-1/gallery-tablet-portrait-obsidian.png)、[危险弹窗](design/phase-1/dialog-obsidian.png)、[英文放大](design/phase-1/gallery-english-large-text.png)。

## 限制与后续

未运行手机专项、iPad mini、实体设备、真实 Safari 14 或整套历史升级浏览器矩阵；本阶段没改存储、备份或更新协议，相关旧测试由 Node 回归及本轮保存／离线浏览器检查覆盖，第二／四阶段按接入范围扩展。fallback 在 Edge 人为关闭原生 dialog 路径验证，不能替代真实 Safari。

历史 Droid Sans Fallback 字体缺少可核验的许可旁文件，院校图像也没有本次新增授权证明，详见素材清单；本阶段不新增、不替换这些素材。业务页面仍使用旧类名，第二阶段必须按组件文档逐步替换并删除废弃实现。路线图中的后续阶段具体产品细节等待相应任务，不提前实施。
