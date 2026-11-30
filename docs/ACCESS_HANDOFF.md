# Qicheng Access 本地交接

访问控制独立接续第三阶段 `29b8bc4`，保存在 `dev/6.1`。运行包版本在第四阶段统一调整。

## 初始化与名单

工作区打开前，启程检查本机初始化状态和当前名单。首次使用或从旧版升级时填写姓名、年级和学校。姓名去除首尾空格后精确匹配。三项资料与初始化标记一起存入浏览器的独立记录。现有工作区、简历资料和备份继续使用原有存储，备份导入无法修改浏览器的初始化记录。

配置由三个字段组成。两份名单均为姓名字符串数组，同一份名单中去除首尾空格后应唯一。两份名单可分别保留同一姓名，切换模式时保留各自内容。

| `mode` | 进入规则 |
| --- | --- |
| `open` | 已填写姓名并完成初始化的用户可以进入 |
| `blacklist` | 放行黑名单之外的姓名 |
| `whitelist` | 放行白名单中的姓名，空白名单会限制所有姓名 |

启动时向当前站点请求一次配置。请求带时间参数且跳过浏览器和 Service Worker 缓存，参数与请求正文都没有个人资料。通过校验的配置缓存到当前浏览器。请求超时、离线、服务器错误和格式损坏沿用最近一次有效配置。没有有效缓存的首次离线启动使用随程序内置的初始全开放配置。已打开的工作区在下一次启动时应用新名单。

受限用户会看到统一提示，可下载现有格式的完整 JSON 备份，也可重新启动以检查新配置。独立工作区 HTML 使用自己的初始化记录和随包内置的初始配置，延续其离线启动方式。

公开名单可由访客直接读取。姓名匹配由浏览器执行，适用于启程界面内的访问管理。用户自行填写姓名，因此无法验证来访者的真实身份。

## GitHub 手动发布配置

仓库为 `HUALAOMING/qicheng-baosong`，固定路径为 `data/resources/access-ratify.json`。应用从当前 Pages 站点的同一路径请求配置。发布分支为 `main` 时，可在仓库的资源目录查找文件。[GitHub 资源目录](https://github.com/HUALAOMING/qicheng-baosong/tree/main/data/resources)

1. 在本机双击打开 `dev/access-admin.html`。导入当前配置后修改模式或名单，再点击「下载 access-ratify.json」。工具以每行一个姓名的格式批量添加，提示并跳过同一名单中的重复项。
2. 首次添加时，在 GitHub 打开 `data/resources/`，使用 **Add file → Upload files** 上传下载的文件。已有文件时，可打开该文件并用铅笔按钮编辑，粘贴新 JSON 后提交。受保护的分支按仓库规则通过新分支和拉取请求完成。[上传文件](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository) · [编辑文件](https://docs.github.com/en/repositories/working-with-files/managing-files/editing-files)
3. 等 Pages 部署完成后，在浏览器打开应用地址下的 `data/resources/access-ratify.json` 并核对模式。应用在下一次联网启动时读取。单改这个文件不需要修改应用源码、重建离线包或调整应用版本号。配置与历史提交位于公开仓库，名单发布前应确认姓名可以公开。

## 工程文件与验收入口

- `js/access-policy.js` 定义配置校验和名单规则。应用和离线管理工具使用同一套规则。
- `js/access-gate.js` 管理联网请求、本机初始化、访问界面和备份导出。应用复用 qicheng-ui 共享字段、按钮和主题变量。
- `scripts/prepare-resources.mjs` 和离线打包流程将可变配置排除在不可变资源哈希之外。Service Worker 将固定配置路径留给网络请求。
- `node tests/access61-browser.mjs` 使用独立的 Edge 及合成资料。默认用同级的 `qicheng-6.0.2-compat` 校验同地址旧版升级。其他环境可把 `QICHENG_ACCESS_LEGACY` 指向 6.0.2 的检出目录。本阶段 UI 验收覆盖桌面和常规平板。
- `node tests/access-webkit61-browser.mjs` 使用已有的历史 Playwright WebKit。可通过 `QICHENG_ACCESS_WEBKIT` 指定 Playwright 安装路径，浏览器路径由 `PLAYWRIGHT_BROWSERS_PATH` 提供。

## 本地结果

- 打包、静态检查及 380 项 Node 测试通过。离线包包含 208 项校验资源，修订号 `00ab4527c7e7`。
- Windows Edge 158 六组通过。覆盖三种模式、首次和旧版同地址初始化、去空格匹配、联网静默检查、首次离线初始化、已安装 PWA 刷新和离线回退。受限导出的原 6.0.2 资料和学习记录通过核对，完整备份恢复验证了初始化记录的隔离。离线打开管理工具后成功导出两份名单，测试期间无 HTTP 请求。[Edge 结果](design/access/edge.json)
- Windows 历史 WebKit 14.2 在兼容模式通过初始化、静态星图、本机保存和深链接。PWA 缓存及重启测试在 Edge 完成。真实 Safari 14.0 和发布地址留给第四阶段。[WebKit 结果](design/access/webkit.json)
- 查看了桌面和常规平板模拟视口。复审后移除了程序聚焦标题时出现的默认外框，并让纯色和平板布局居中。[浅色初始化](design/access/setup-light.png) · [纯色平板](design/access/setup-solid-tablet.png) · [深色升级](design/access/upgrade-dark.png) · [英文受限页](design/access/restricted-dark.png) · [离线管理工具](design/access/developer-tool.png)

第四阶段运行历史浏览器脚本时，启动准备需先完成合成身份初始化。访问专项脚本包含完整示例。
