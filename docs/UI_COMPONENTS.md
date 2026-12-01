# 共享 UI 组件

原生 HTML/CSS/JavaScript，无框架、第三方运行依赖或网络字体。开发样本：[UI Gallery](../dev/ui-gallery.html)。

## 接入

```html
<link rel="stylesheet" href="css/design-tokens.css">
<link rel="stylesheet" href="css/ui-components.css">
<section class="qc-scope" id="settings"></section>
```

```js
import {qcSwitch, qcGroup} from './js/ui-components.js';
const motion = qcSwitch({
  label: '界面动态', value: true,
  onChange(value) { /* 立即更新绑定状态；失败回退时也会调用 */ },
  async persist(value) { /* 接入已有设备设置接口；必须等待提交 */ },
  onError(error) { /* 展示就近失败信息，不能吞掉错误 */ }
});
document.querySelector('#settings').append(qcGroup({title:'外观', rows:[motion]}));
// 页面销毁时：motion.destroy();
```

根容器必须有 `qc-scope`；弹窗自带作用域。按需创建、挂载；模块导入本身不访问 DB、不写存储、不注册全局路由。所有显示文案均由调用方提供并经 textContent 写入；第二阶段传入现有 `tr()` 结果。返回 DOM 的函数不自动挂载；含生命周期的控制器以 `.element` 挂载，离开页面调用 `.destroy()`（如果提供）。

## 接口表

| 导出 | 参数／返回 | 行为与约束 |
| --- | --- | --- |
| `qcButton` | `{label,variant,icon,disabled,onClick}` → button | variant：primary、secondary、quiet、danger；type=button；导航用链接行 |
| `qcIcon` | `name` → SVG | 24×24 viewBox，1.7 线宽；装饰 aria-hidden；独立按钮由调用方给名称 |
| `qcGroup` | `{title,actions:Node[],rows:(Node或控制器)[]}` → section | 标题语义、一个圆角列表、内缩细线；组操作集中在标题右侧 |
| `qcRow` | `{title,note,icon,href,status,control,onNavigate}` → div/a | 有 href 时用导航行及进入箭头。普通行可通过 control 放入已有控件的 DOM 或控制器，供窄容器换行。导航只截获无修饰左键 |
| `qcSwitch` | `{label,note,icon,value,disabled,onChange,persist,onError}` → 控制器 | 原生 checkbox + role=switch，label 整行点击；Space；不用于任务选择 |
| `qcChoice` | `{label,options,value,onChange,kind,panels}` → 控制器 | 默认 segmented/radiogroup；kind=tabs 生成 tablist；options 为 `{value,label,disabled?}[]` |
| `qcBreadcrumb` | `{items,label,onNavigate,onBack,onUp,maxVisible}` → 控制器 | items 为 `{label,href?,…业务元数据}[]`；最后一项当前页；maxVisible 最少3、默认4 |
| `qcMenu` | `{label,items}` → 控制器 | items 为 `{label,icon?,disabled?,danger?,onSelect}`；菜单项 action 不能直接破坏数据 |
| `qcDialog` | `{title,message,confirmLabel,cancelLabel,danger,onConfirm}` → 控制器 | 初始焦点在取消；确认支持 Promise；失败保持打开并显示错误 |
| `qcField` | `{label,name,value,type,options,hint,disabled,onChange}` → `{element,control,setError}` | 有 options 为原生 select，否则 input；options 为 value/label；change 提交值 |
| `qcCheckbox` | `{label,value,disabled,onChange}` → `{element,input}` | 任务完成、批量选择；label 共用点击区 |
| `qcSlider` | `{label,min,max,step,value,onChange}` → `{element,input}` | 原生 range + output，input 即时反馈数值 |
| `qcEmpty` | `{title,message,action:Node}` → div | 简短方向与下一步，不重复系统说明 |
| `qcDisclosure` | `{title,note,icon,content:文字或Node}` → details | 原生 summary 键盘展开，同组详情渐进披露，统一箭头 |
| `qcStatus` | `(text,tone)` → span | tone neutral/success/warning/danger；文字+图标+原子 status live region |

`qcIcon('right')` 为 Disclosure Indicator，导航行会自动添加；独立使用时可加 `qc-disclosure` 类。统一图标路径为 [ui-icons.js](../js/ui-icons.js)，旧 `uiIcon53()` 已引用同一注册表，原有 path 输出保持一致。

## 状态、异步与生命周期

Switch 控制器：`.input`、只读 `.value`、`await .setValue(boolean,{notify=false,save=false})`、`.setDisabled(boolean)`、`.destroy()`。用户操作默认 notify+save；程序化绑定默认只更新视图，避免回调循环。状态立即变化，持久化期间禁用重复输入并设置 aria-busy；异常回退上一值并调用 onError，返回 false。成功返回 true。提供 persist 时必须提供可见错误反馈，不能把内存更新当保存成功。组件不选择存储位置；Gallery persist 只是 Map。

Choice 控制器：`.value`、`.setValue(value,{notify=false})`、`.refresh()`、`.destroy()`。value 为字符串；无效／禁用值返回 false。方向键循环，Home／End 跳首尾，跳过禁用项；点击、Space、Enter 均为原生按钮行为。挂载后 refresh 对齐选中底板；ResizeObserver／resize 跟随宽度变化。tabs 的 panels 按 options 顺序一一对应，设置 aria-controls、tabpanel、hidden，不参与全局路由。

外观设置和 Gallery 用 `qcRow({title,control:choice})` 将分段选择器放在行尾，使用 `qcSwitch` 承担整行开关。应用启用低性能模式时通过组件动效变量缩减过渡时长。产品层负责维护偏好和卸载控制器。

Breadcrumb 控制器：`.setItems(items)` 动态刷新，`.back()` 调用历史接口，`.up()` 传入倒数第二级给上级接口。组件本身不修改 URL 或全局路由。长路径保留根和末两级，中间「…」可展开所有祖先，`overflowLabel` 提供展开按钮的本地化名称。当前名称视觉省略时仍保留完整文本和 title。中英文 label 与各项名称由调用方提供，Gallery 两语言可操作。

Menu 控制器：`.trigger`、`.open(last=false)`、`.close(restore=false)`、`.destroy()`。方向键、Home／End 跳过禁用项；Escape 回到触发器，Tab 关闭后正常移动；外部点击／焦点离开关闭。销毁清理 document pointerdown 监听。

Dialog 控制器：`.open({forceFallback=false})`、`.close()`、`.destroy()`。默认原生 showModal；缺失时 fallback 遮罩、背景 aria-hidden、手动焦点循环；不依赖 Safari 14 的 inert。异步确认过程中禁止二次确认与取消，完成后关闭；拒绝时显示错误并保持打开。不要同时堆叠多个弹窗。destroy 在页面拆卸时调用。forceFallback 仅用于验收；真实 Safari 仍需后续设备验证。

单按钮公告传入 `cancelLabel: null`。焦点落在确认按钮，Escape 与点击该按钮均执行确认。正文可以传入文本或已构造的列表元素。关闭事件在原生和兼容弹窗中都可用于安排下一个启动界面。版本公告在 `js/release-notice.js` 按版本维护中英文内容，关闭状态保存在本机。

Field `.setError(message)` 同步 invalid、关联描述与错误显示；清空字符串移除错误。业务验证由调用方负责，不为示例引入新数据规则。

## 渐进接入与验证

第一阶段仅接续旧颜色别名及 SVG 注册表；不批量替换业务页面，不改核心结构／备份／导航。第二阶段逐页接入组件，替换后移除旧局部样式和事件绑定。组件外观只修改 tokens 和共享 CSS；业务页面不写覆盖同类控件的新规则。

命令：`node tests/foundation61-browser.mjs`。实际测试与两主题截图在 [phase-1](design/phase-1/)；保存、导入或 PWA 接入后另运行对应原有回归。Gallery 需通过本地静态服务打开，不从 file:// 加载 ES modules。
