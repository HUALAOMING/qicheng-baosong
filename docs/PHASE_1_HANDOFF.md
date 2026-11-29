# Qicheng 6.1 Phase I 交接

日期：2026-11-29。第一阶段完成，停止于设计基础工程。下一阶段继续同一 `qicheng-6.1` 工程的 `dev/6.1` 分支；不在原旧工作区开发。

## 基线、分支与检查点

- 正式基线 6.0.2：`ce65a4d63da505db63a2a60c02a0ad451018971b`，经只读 GitHub API 与 main 核对一致。
- 原 `qicheng-ai-standards-local` 的 5.5.1-beta 未提交修改全部保留；原 `qicheng-6.0.2-compat` 保持干净，main 不变。连续工程从干净 6.0.2 完整复制后建立 `dev/6.1`。
- 本阶段检查点提交标题：`feat(6.1): establish design foundation and shared components`。可用 `git log -1` 获取此交接所在提交，无须为写入自身哈希制造额外提交。
- 未推送、合并、Release、部署或发布线上更新；本地包版本仍为 6.0.2，第四阶段再统一版本。

## 实际文件范围

| 范围 | 文件 |
| --- | --- |
| 工程规范 | AGENTS.md、DESIGN.md、README.md、docs/ROADMAP_6.1.md、docs/UI_COMPONENTS.md、docs/NAVIGATION.md |
| 交接／设计报告／素材核对 | 本文件、docs/DESIGN_REPORT_6.1_PHASE_1.md、docs/DESIGN_ASSETS.md |
| 项目技能与复用指导 | .agents/skills/qicheng-ui/SKILL.md 及 references；带入原本可用的 frontend-design、ui-ux-pro-max、web-design-guidelines、refero-design，保留许可及指导 |
| 变量／组件样式 | 新 css/design-tokens.css、css/ui-components.css；css/ui-foundation60.css 既有颜色转别名 |
| 图标／组件逻辑 | 新 js/ui-icons.js、js/ui-components.js；js/ui53.js 从共享注册表读取既有路径 |
| 最小应用接续 | index.html 加载 tokens；不接入 Gallery 或组件路由 |
| Gallery | dev/ui-gallery.html、dev/ui-gallery.css、dev/ui-gallery.mjs |
| 开发卫生 | .gitignore 排除 Python 技能运行缓存 |
| 验收脚本 | tests/capture-foundation-baseline.mjs、tests/foundation61-browser.mjs、tests/foundation61-app-browser.mjs |
| 截图与证据 | docs/design/phase-1 下两主题原页面、桌面／笔记本／常规平板 Gallery、英文125%文字、焦点、菜单、危险弹窗及 JSON 结果 |
| 必需重建产物 | assets/editable-template.html、data/static-resources.json、service-worker.js；由 npm run package 生成，不手改 |

核心数据模型、存储层、导入导出、备份协议、SW 模板、兼容层、业务页面路由与星图源码未修改。

## 组件接口与设计决策

接口细节以 [UI_COMPONENTS](UI_COMPONENTS.md) 为准。主导出：qcGroup／qcRow／qcDisclosure、qcSwitch、qcChoice（segmented／tabs）、qcBreadcrumb、qcMenu、qcDialog、qcButton、qcCheckbox、qcSlider、qcField、qcEmpty、qcStatus、qcIcon。

挂载 DOM 或控制器 element 于 `qc-scope`，页销毁调用控制器 destroy。文案由调用者传入 tr() 结果；组件不直接读写资料。开关 setValue 支持 notify/save，提交期间防重复，失败回退；persist 必须接既有事务完成点。Choice 有 setValue/refresh/destroy，breadcrumb 有 setItems/back/up；back/up 是待第二阶段接入的回调，不操作全局路由。菜单与弹窗支持键盘、焦点恢复，dialog 有 Safari 14 fallback。Gallery 只用 Map 模拟提交，不接 DB／SW。

设计锁定暖金浅色、琥珀深色、成功绿、危险红；低装饰统一容器、44px 点击区、系统中文字体、内缩细线。旧 ui-* 精确别名确保现有业务控件颜色不变；旧 icon3 与页面类名留到接入时逐步清理。未新增 UI 框架、在线字体、CDN 或图片依赖，品牌／星图原样保留。

## 功能验收

1. `npm run package`、`npm run check`、`npm test` 依次通过。最终199资源，revision `bf51bf00781f`；363个现有 Node 测试通过，0失败、0跳过。未另行重跑未改动 6.0.2 的完整 Node 基线，正式基线以提交与实际文件核对为准。
2. `node tests/foundation61-browser.mjs`：20项通过，覆盖全部组件、异步失败回退、语义与键盘、native/fallback 弹窗、路径／长文本、中英文、125%文字、减少动态、两主题对比和视口溢出。见 [组件证据](design/phase-1/component-evidence.json)。
3. `node tests/foundation61-app-browser.mjs`：7项通过，覆盖启动／路由、图标路径一致、旧颜色精确别名、输入不保存、显式保存重载、原 dialog helper、真实 SW 完整校验缓存及离线重启、打包 HTML。见 [应用证据](design/phase-1/app-evidence.json)。
4. 73个规范相对链接、五项指定技能可读性、静态资源清单及差异范围核对通过。所有运行用例使用新 Edge 上下文、独立本地地址、合成资料；未接触日常浏览器、线上存储或个人资料。

## 视觉验收

Edge 模拟视口：1440×1000、1280×800、1024×768、820×1180；深浅各一套。实际查看桌面与常规平板两主题、英文大字、菜单／危险弹窗、焦点原图。发现并修正 disabled 原生控件透出、长路径溢出、过渡帧截图及隐藏 skip link 出图。结果见 [设计报告](DESIGN_REPORT_6.1_PHASE_1.md)和 [截图目录](design/phase-1/)。

未运行：手机专项、iPad mini 专项、实体设备、真实 Safari 14、整套历史升级／多窗口更新浏览器矩阵。fallback 验证属于 Edge 中的能力降级模拟，不等于 Safari 实测。核心数据／备份／升级流程未改，本阶段不扩大到完整发布验收。

## 遗留事项与第二阶段要求

- 第二阶段才接入全局层级、动态路径、历史返回与上一级；先盘点 route→ancestor 映射，保留入口、搜索跳转与未保存提示。
- 逐页采用本次组件，接入真实设置／数据接口，删除被替代的旧 CSS 与事件，避免新旧设计系统长期并行。不要把 Gallery 内存适配器用于正式保存。
- 备份优化继续沿用模块边界、校验／预览确认、修订号和原子事务；不得擅改数据结构或改成输入自动持久化。
- 历史 Droid Sans Fallback 字体缺少独立许可旁文件，院校图像未获得本次新增许可证明。第四阶段分发前补查准确来源，见 [素材核对](DESIGN_ASSETS.md)。本阶段不新增／替换这些素材。
- 真实 Safari 与实体平板留到后续可用设备验收；不要将本轮模拟视口描述成实体测试。
- 下一阶段规格到达前停止；本阶段无远端动作授权，未来推送／合并可能触发 Pages，须先说明并取得具体授权。
