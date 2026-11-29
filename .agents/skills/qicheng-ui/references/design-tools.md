# 启程前端设计工具

启程的任务目标、两套主题、离线要求和现有组件以 [DESIGN.md](../../../../DESIGN.md) 为准。外部案例只提炼布局、信息层级、组件状态和交互细节，落地沿用项目的原生 HTML、CSS 和 JavaScript。只在有具体设计或审查需要时加载对应技能。

| 使用场景 | 项目技能 |
| --- | --- |
| 新页面或较大改版要确定视觉方向、字体层级和布局 | [Frontend Design](../../frontend-design/SKILL.md) |
| 查表单、响应式布局、无障碍、排版或交互建议 | [UI UX Pro Max](../../ui-ux-pro-max/SKILL.md)。优先按问题查询，结合中文可读性、现有主题和离线条件筛选结果。 |
| 检查现有界面的焦点、键盘、表单、动效或响应式问题 | [Web Design Guidelines](../../web-design-guidelines/SKILL.md)。可联网时读取最新规则，离线可用附带的规则快照。 |
| 改版前需要对照真实应用的画面和流程 | [Refero Design](../../refero-design/SKILL.md)。可用其自带资料和用户提供的参考。 |

## 外观改版流程

1. 读取 Frontend Design、UI UX Pro Max、Refero Design 和 Web Design Guidelines 的入口说明。给各工具安排具体用途并告知用户。现有项目的风格、业务逻辑和用户要求共同决定设计方向。
2. 查看受影响页面的原尺寸截图，具体指出排版、间距、表面层级、信息密度和操作组织的问题。先根据真实内容确定短的设计方案。保留数据模型与操作语义时，可重排页面布局、修改字体尺度和组件形态。普通小修沿用现有方向即可。
3. 大幅改版时，用 Refero 的方法研究相关页面或用户提供的参考，说明可借鉴的具体细节。有实时连接就检索案例，其他情况下可用公开可访问的产品页面和自带资料。找不到合适案例时说明限制，用现有产品和任务目标推进。
4. UI UX Pro Max 优先查询具体问题，核对结果与工具型中文 PWA 的用途是否相符。通用设计方案生成器可能匹配到营销落地页或其他产品类型，需要调整查询；持续不匹配时使用领域建议并说明结果。配色、外部字体和新布局进入产品前都需与现有主题、中文可读性及离线条件核对。
5. 用 Web Design Guidelines 检查受影响代码的焦点、键盘、标签、表单和窄屏状态。渲染后查看原尺寸截图，核对设计方案和 [视觉检查要求](../../../../DESIGN.md)。拼图可用于浏览全貌，文字和按钮仍需查看原图。修正可见问题后再复查相关页面。
6. 交付中简述采用的方案、实际查阅的技能或参考、看过的页面状态及存在的局限。用清晰的最终截图供用户评价设计效果。

## 设计案例

- [Mobbin](https://mobbin.com/) 和 [Refero](https://refero.design/)用于看真实产品的设置、表单、空状态、导入流程和手机适配。外部检索使用通用设计术语，示意内容沿用虚构资料。
- [shadcn/ui](https://ui.shadcn.com/docs/components) 和 [21st.dev](https://21st.dev/) 用于对照弹窗、表格、筛选器等组件的结构和状态。在启程里复用已有原生组件和 CSS 变量。
- 需要实时案例检索时可按服务说明连接 [Mobbin MCP](https://mobbin.com/mcp) 或 [Refero MCP](https://github.com/referodesign/refero_skill#chatgpt--codex)。两项实时检索都需要对应的付费服务和账户登录。项目中配置的是公开案例入口和本地技能。

## 安装来源

- [Anthropic Frontend Design](https://github.com/anthropics/skills/tree/1780c5e5a552fd4d1c9d6a7b0cab26b0c2bef064/skills/frontend-design) 保留原文件和许可。
- [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/tree/0e8d408204fdc66b8189960dd28cc20d71db188e/.claude/skills/ui-ux-pro-max) 保留查询脚本、数据、参考和许可。查询示例改用启程的本地技能路径。上游开发测试文件留在上游仓库。
- [Vercel Web Design Guidelines](https://github.com/vercel-labs/agent-skills/tree/1a2c79d4e6c4a2283dc2c614b6538cbe1ed5ca62/skills/web-design-guidelines) 增加[离线规则快照](https://github.com/vercel-labs/web-interface-guidelines/blob/434b7f91364665f2f733b310ec54809bf8f37937/command.md)及其许可，另补充按页面定位审查范围。
- [Refero Design](https://github.com/referodesign/refero_skill/tree/2382e518f90096df607196b9a635da2d1bc142f9/skills/refero-design) 保留自带参考及许可，触发范围收窄到启程较大改版和明确的参考调研任务。
