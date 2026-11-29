# Qicheng 6.1 第二阶段交接

第二阶段在 `qicheng-6.1` 的 `dev/6.1` 接续第一阶段检查点 `820ac42`。正式基线为 6.0.2 的 `ce65a4d`。本地检查点使用提交信息 `feat(6.1): reorganize navigation and improve backup recovery`。本阶段交付内容为信息架构、业务入口与备份恢复。发布版本号仍沿用 6.0.2，GitHub 和线上站点没有发布动作。

## 页面与路由

| 一级入口 | 实际页面及从属关系 | 兼容入口 |
| --- | --- | --- |
| 首页 `home` | 阶段目标、待办、快捷入口。点击信息录入进入该中心，练习相关快捷入口直接进入对应栏目 | 原首页、每日一句 `daily-quote` |
| 学习中心 `explore` | 练习中心、学习规划、阅读中心、自我介绍。保留当前阶段目标和首页联动 | 首页及全局搜索入口 |
| 练习中心 `quiz` | 普通练习 `quiz`、专项与计时模拟 `training60`、错题与收藏 `learning-review`、题库管理 `question-bank`、答题记录 `quiz-history`、练习统计 `practice-dashboard` | `learning-stats` 归入练习统计。数据看板快捷入口到同一统计页 |
| 题库与答题记录 | `question-bank:subject/<id>` → `question-bank:bank/<id>` → `question-bank:pack/<bank>/<source>` 或全部题目 → `question:<source>/<question>`。`quiz-history:<id>` 查看历史快照 | 题目与历史使用原有稳定身份。现有设置题库文件入口将校验交接给练习中心 |
| 学习规划 `planning60` | 阶段规划、待办 `tasks60`、专注 `focus60`、学习日历 `calendar` | 原直达路由及首页联动 |
| 阅读中心 `reading` | 经典 `classic:<id>`、阅读进度书目 `reading-progress` 和 `reading-book:<key>` | 信息录入的 `learning` 仍是用于资料和简历的阅读经历，支持显式复制 |
| 自我介绍 `self-introductions` | 文稿列表 → `introduction:<id>`，保留语言、时长、字号、复制、计时和编辑 | 个人陈述的导入选择保留 |
| 信息录入 `information` | `profile`、`education`、`statement`、`academics`、`scores`、荣誉、经历、实践、`achievements`、`learning`、`custom` | 荣誉、经历、实践分别以 `sort-*` 浏览排序，以 `awards`／`experiences`／`practices` 录入编辑。原链接均可用 |
| 资料中心 `materials` | `files`、`images`、`my-resumes` 各有 `:<folder 或 item>/<id>`，另有 `outputs`、`archive` | 沿用实际文件夹与未分类层级。原件、附件引用、上传简历身份和已导出文件保留 |
| 简历管理 `resumes` | 统一版本列表 → `resume-editor:<id>`／`resume-review:<id>`。`export-center` 使用现有模板和导出格式 | `studio` 进入当前版本顺序编辑。窗口受限时编辑路由自动转审阅 |
| 数据看板和院校 | `dashboard` 查看资料和成绩，`universities` 下含 `schools`、`school:<name>` 与 `exam-calendar` | 原快捷入口保持有效 |
| 设置 `settings` | `settings:appearance`、`:navigation`、`:learning`、`:storage`、`:importexport`、`:updates`、`:about`。数据与存储下的 `safety60` 负责完整备份、同步及快照 | `backup` 进入导入与导出，旧 `settings` 地址仍开启外观页。数据与存储和导入与导出各有明确入口 |

地址采用 `#route=` 加编码后的路由。由 `js/navigation61.js` 生成真实父级，模块提供动态显示名。已有路由数据在备份和迁移中继续接受。搜索可直达文件、题目、文稿、资料记录和设置。点击「返回」使用实际访问历史，搜索返回会恢复查询。点击「上一级」进入业务父级。导航保留工作区待保存输入、运行中的练习草稿和原有独立提交。跨设备备份沿用原有格式和工作区数据库。

## 组件接入

面包屑沿用 `qcBreadcrumb`，新增 `overflowLabel` 提供中英文折叠名称。题库、书目、简历、文件夹和文件使用 `qcGroup` 与 `qcRow`。低频操作使用 `qcMenu`，批量文件选择使用复选框。练习、学习规划等独立页面栏目使用真实路由链接。设置和备份沿用共享组件与主题变量。全局样式接入位于 [index.html](../index.html) 与 [navigation61.css](../css/navigation61.css)。

文件夹采用现有实际数据模型的一层分类，文件详情附属相应文件夹。本阶段未增加多级文件夹字段。备份预览条目可以按需展开，使用现有分组、分段选择、状态、表单和确认弹窗组件。预览选择不会重建当前列表，筛选恢复后保留选择和展开状态。

## 备份恢复与数据安全

普通用户可按「模块 → 记录名称 → 字段」查看本机和导入版本。语义层以稳定 ID 及关联数据解析文稿、任务、书目、题目和附件名称。标题仍可使用用户原文。未知字段和历史数据保留高级入口。显示名称不用于身份识别或写入。

默认安全合并只补充新增记录。本机独有项、冲突、空白和删除标记分别处理。选择优先级为记录、模块、整体。覆盖和删除前显示影响数量，并要求明确确认。分模块包缺项不产生删除。已交卷空草稿和题目删除标记也受保护。预览后本机有新修订时禁止写入。应用前创建并校验保护快照，已选记录与原件在带时钟条件的事务中提交。完整 JSON、快照、外部目录、分模块入口和工作台启动 JSON、粘贴的旧备份文本均进入比较。独立紧急恢复文档仍用于启动失败时的校验替换。详见 [备份恢复规则](BACKUP_RECOVERY_6.1.md)。

## 子智能体与整合

| 工作树 | 负责内容 | 整合记录 |
| --- | --- | --- |
| practice | 练习中心、逐层题库、题包导入、错题收藏、历史和统计 | `f43feb5`、`7470674`、`1a4aaf8`、`1cccd8b` |
| learning | 阶段、待办、专注、日历、阅读、文稿与页面帮助 | `14eac2b`、`6de4930`、`efe630a`、`c550743` |
| backup | 独立完成语义解析、差异预览、校验、合并及回归 | `d464c3c`、`6a19692`、`949ac9c`、`fcd3bdf` |
| 主智能体 | 路由、面包屑、全局历史、资料、简历、设置、公共入口和整体验收 | 审查并整合三条工作树。覆盖启动与粘贴备份的旧入口，修正回归脚本对旧结构和旧控件的依赖 |

## 功能验收

最终本地包有 205 项资源，清单修订号为 `94f18d2aa144`。依次运行 `npm run package`、`npm run check`、`npm test`。376 项 Node 测试通过，无失败和跳过。

| Windows Edge / Playwright | 结果 |
| --- | --- |
| navigation61 | 8 组通过。旧路由、深链接、历史和父级、搜索查询恢复、待保存输入和练习草稿、真实文件字节、启动及粘贴备份入口、桌面和平板 |
| banks531、learning53、import531、training60 | 题库 9 组、练习 8 组、导入 4 组和专项训练回归通过。覆盖共享题目 ID、取消导入、原子新建和导入、历史快照、错题收藏和答题保护 |
| learning61、planning60、tasks-focus60 | 阅读与文稿详情 3 组、规划 6 组、待办和专注通过。覆盖首页与倒计时联动、周期任务、回滚、跨窗口计时、真实 Service Worker 离线冷启动、独立 HTML |
| files54、resume-scores54 | 文件 3 组、简历和成绩 5 组通过。验证文件夹移动、ZIP 原件、删除文件夹保留文件、版本克隆和底稿引用 |
| safety61、safety60、modular54 | 新备份比较 5 组、外部历史恢复与旧窗口保护、常规平板分模块 4 组通过。独立备份工作树还通过 28 项定向 Node 检查。使用合成资料和隔离数据库及临时目录 |
| migration54 | 6 组通过。5.3.2 同地址迁移、显式保存、旧完整 JSON 导入、约 1.3 MB 原件字节和未知学习记录保留 |

浏览器脚本分开运行。旧版完整恢复与 5.4 格式在有关回归中验证。同地址旧数据迁移与最终包的离线启动已通过。完整的 Service Worker 安装更新矩阵、真实 Safari 14、实体设备、手机专项及 iPad mini 专项留待后续验收。

## 视觉验收与第三阶段

Windows Edge 使用 1440×950、1024×768、820×1180 等模拟视口检查两主题。主要路径能折叠，常规平板关键控件可达，测试未发现页面横向溢出。另查看学习规划、文稿、阅读、设置和分模块比较。原有星图、艺术配色及页面切换行为继续沿用。第三阶段可依据新外观规格继续调整顶部留白、工具页面的星图明暗以及设置中的外观模式。

[学习中心浅色](design/phase-2/learning-desktop-light.png) · [题库平板深色](design/phase-2/banks-tablet-dark.png) · [文件平板浅色](design/phase-2/files-tablet-light.png) · [备份比较](design/phase-2/backup-comparison-desktop.png)
