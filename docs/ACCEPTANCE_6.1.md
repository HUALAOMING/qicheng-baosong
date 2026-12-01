# 启程 6.1.0 验收

## 工程与构建

在 6.0.2 正式提交 `ce65a4d` 上集成了设计基础 `820ac42`、信息架构与数据安全 `79c06af`、视觉与动态星图 `29b8bc4`、Qicheng Access `772b027`。第四阶段加入按版本记忆的公告和必需更新，沿用原 Pages 地址、安装范围、`qicheng-v4` 工作区和恢复页。

`npm run package`、`npm run check`、`npm test` 依次通过。正式包包含 209 项校验资源，修订号 `11a38cf8ebb7`，`mandatoryUpdate: true`。382 项 Node 测试通过，零失败和跳过。正式授权配置为 `open`，两份名单为空。UI Gallery、开发者工具、可变名单和测试目录均在离线资源清单之外。

## 功能验收

| 范围 | 已复核结果 |
| --- | --- |
| 备份与恢复 | Edge 通过备份比较 5 组、外部目录与历史恢复 2 组、分模块 5 组，覆盖业务名称和字段、选择性合并、损坏备份、原件哈希、过期预览、多窗口阻断及保护快照。 |
| 导航与业务 | Edge 通过导航 8 组、阅读与文稿 3 组，覆盖旧路由、父级与访问历史、搜索、练习草稿、文件字节和真实名称。题库、练习统计、学习规划、简历和资料保留前两阶段已通过的业务证据。 |
| Access 与公告 | Edge 通过 7 组。新旧用户均需填写三项本机资料，名单仅按去空格后的姓名匹配。验证三种模式、空名单、重复与空值、在线名单变更、404、503、损坏配置、离线回退、受限导出和离线授权工具。备份恢复无法改写本机初始化，拒绝后更改路径也无法启动工作台。公告在通过后显示，单按钮关闭后按设备和版本记忆，刷新、另一窗口或离线重启不重复显示。 |
| 强制更新 | 实际 Edge 6.0.2 受控 PWA 验证损坏发布回退、忙碌操作与编辑窗口阻止激活、恢复后自动保存与换版。保留工作区资料和未交卷答案。关闭并重新打开同一隔离浏览器配置，正常导航即可自动换版，无需点击更新。 |
| 兼容及恢复 | Windows Edge 的桌面恢复脚本通过 9 组，覆盖三种运行模式、失败诊断、保护快照、附件字节、离线恢复页及恢复启动。历史 Windows WebKit 14.2 通过兼容模式、静态星图、初始化、深链接和公告关闭。 |

线上旧版与本地破坏性测试分别使用独立 Edge 配置和合成资料。外观开关、Access 初始化与公告的本机记录独立于工作区备份。

## 实际问题与修复

- 安全合并按稳定题包 ID 比较归属，显示实际题包及题库名称，避免新增题包失去题库关联。
- 分模块导入先拒绝外来本机指针，再允许已记录的本机附件参与比较。统一两侧的照片预览投影，避免虚假覆盖计数。回归核对了原教育附件、照片引用与 512 KiB 原件字节。
- 跳过启动深链接的跨页动画快照，避免首次公告短暂被页面过渡遮住。
- 复用旧版已支持的多窗口保存协议执行必需更新。资源校验及数据保存均完成后才激活并刷新。

## 视觉与限制

Edge Gallery 20 组及星图 6 组通过。使用桌面、笔记本和常规平板视口，原尺寸复查了练习列表、路径、两主题外观设置和公告。验证 24 颗独立星体及真实时钟彗星、四种模式、重载持久化和后台暂停。按 qicheng-ui、Apple Design、Frontend Design、UI UX Pro Max 和 [Web Interface Guidelines](https://raw.githubusercontent.com/vercel-labs/web-interface-guidelines/main/command.md) 核对层级、焦点、控件和减少动效。复用[第三阶段证据](PHASE_3_HANDOFF.md)。

- 浏览器决定已运行的旧 PWA 何时发现新 Worker。6.0.2 缓存界面在此之前可能短暂显示原有「稍后」。实测关闭该提示仍会自动升级。校验失败、离线或无法安全保存时继续提供已缓存旧版。
- 未实测实体 Safari 14.0、实体平板或操作系统 PWA 安装外壳。范围为 Chromium PWA 实际 Service Worker 生命周期及模拟目标视口，手机和 iPad mini 专项不在本版验收范围。
- Access 为客户端姓名校验。公开授权文件可直接读取，访客自行填写姓名。第三方院校图像来自旧版，未取得全部独立再分发授权的核验材料。历史 Droid Sans Fallback 已比对上游字体字节并附带声明。

## 发布

- 2026-12-01 已快进发布至 `main` 并建立正式标签 `v6.1.0`。GitHub Pages 的构建和部署均成功。[正式提交 1bcc2f8](https://github.com/HUALAOMING/qicheng-baosong/commit/1bcc2f8f8548444a923704c6491ca308a191f055) · [v6.1.0](https://github.com/HUALAOMING/qicheng-baosong/tree/v6.1.0) · [Pages 部署](https://github.com/HUALAOMING/qicheng-baosong/actions/runs/46682345578)
- 线上清单确认 6.1.0、`11a38cf8ebb7`、`mandatoryUpdate: true`。首页、恢复页、Worker、安装清单和代表性样式及脚本与正式构建的 SHA-256 一致。[打开启程](https://hualaoming.github.io/qicheng-baosong/)
- 正式授权文件位于 `data/resources/access-ratify.json`。[配置文件](https://hualaoming.github.io/qicheng-baosong/data/resources/access-ratify.json)
- 部署前在独立的持久化 Edge 配置安装线上 6.0.2，确认旧 Worker 已控制页面后保存合成资料和学习记录。部署后正常打开同一地址即自动升级，无更新按钮交互。新版本保留两条记录，读取正式名单，按顺序显示初始化和更新公告，进入首页、练习、题库及外观设置。离线重启仍可进入 6.1.0，已完成的初始化和已关闭的公告均不重复出现。可复查 [验收脚本](../tests/release61-live-browser.mjs)。
