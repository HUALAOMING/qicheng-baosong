# 设计素材与离线清单

核对日期：2026-11-29。第一阶段不替换品牌图标或星图，不新增在线字体、图片或图标 CDN。

| 素材 | 来源／处理 | 规格／许可核对 |
| --- | --- | --- |
| `assets/icons/icon.svg` 及安装 PNG | 原 6.0.2 品牌素材，原样保留 | 品牌标识保持比例，Gallery 只引用已有 SVG；未新增第三方标识 |
| `js/ui-icons.js` | 从原 `ui53.js` 提取全部路径；补充原 helpers 中 folder、spark 及简单 right/more/file 几何路径 | 24×24 网格、1.7 线宽、圆端圆角、currentColor；旧 glyph 逐项一致性测试通过，无新增图标库 |
| `js/utils/helpers.js` 的 `icon3()` | 历史 1.65 线宽实现保留 | 第二阶段逐消费者迁移到注册表后清理，避免一次改变所有旧页面 |
| `css/celestial-atlas.css`、`celestial-motion.css` | 原有程序化 SVG／CSS 星图，原样保留 | 第一阶段不制作新星图，不更换艺术蓝灰；新控件的主操作色仍暖金／琥珀 |
| `assets/images/university-*` | 原有49所院校图像，原样保留 | Gallery 不使用；品牌／机构图像不是新组件图标，不以本次核对宣称已获得所有机构再分发授权 |
| `assets/fonts/latin.ttf` | 原有 DejaVu Sans，原样保留 | 直接解析 TTF name table 确认家族与内嵌 Bitstream／Arev 许可文本、版权与许可地址；未增加外部请求 |
| `assets/fonts/cjk.ttf` | 原有 Droid Sans Fallback，原样保留 | 第四阶段核对与 MuPDF 1.26.0 同名字体的 SHA-256 完全一致。发行附带 Android Open Source Project 的 [Apache 2.0 许可及声明](licenses/DroidSansFallback-NOTICE.txt)。[上游字体](https://github.com/ArtifexSoftware/mupdf/blob/1.26.0/resources/fonts/droid/DroidSansFallback.ttf) |
| `docs/design/phase-1/*.png` | 本机 Edge 对合成 Gallery／空工作区截图 | 本次开发证据，可随工程保存；无真实个人资料 |

Gallery 使用本机系统字体；新增图标全部是项目内联 SVG，不需要网络。组件、tokens 与注册表列入正式静态资源清单并通过 SW 哈希及离线加载检查；`dev/` 和设计报告不加入 PWA 缓存，也不进入产品导航。

## 技能资源

第三阶段沿用原天文图册、轨道与程序化星云，仅扩展 SVG 星体参数和 CSS 彗星图层。顶部渲染由页面运行时生成。证据截图来自合成资料和独立的 Edge 上下文，见 [第三阶段交接](PHASE_3_HANDOFF.md)。

本地旧工作区已有的 frontend-design、ui-ux-pro-max、refero-design、web-design-guidelines 与 qicheng-ui 已带入连续工程，保留原许可文件与附带资料，不在 PWA 运行时加载。Frontend 为 Apache-2.0，UI UX Pro Max 为 MIT，Refero 与 Web 指南保留各自 LICENSE；精确许可文本以各目录文件为准。

apple-design 从本机 `C:/Users/LHM66/.agents/skills/apple-design/SKILL.md` 读取；未将来源不明的整个主机技能复制入仓库。落实后的启程规则已写入 DESIGN 与项目 qicheng-ui 技能，可供后续环境直接读取；未来无此主机技能时需记录缺失，不能声称实际使用。
