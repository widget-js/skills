# 组件预览图

更新截图时按“截图与元数据”执行；处理添加组件页的 Loading、破图、闪烁或放大层级时读“预览图展示”。模板路径均相对于本技能根目录。

## 截图与元数据

### 1. 确认组件与工具

读取项目的组件定义（通常为 `src/widgets/<name>/<name>.widget.ts`）和 `public/widget.json`，按本地化标题与完整 `widget.name` 确认目标。同名多个实例时检查截图工具的选择能力；当前按名称截图的宿主实现取第一个匹配窗口，不能声称指定了某个实例。

先发现当前环境可用的 Widget.js MCP 工具并读取参数定义。常用工具：

| 工具 | 用途与参数 |
| --- | --- |
| `widgetjs_get_widgets` | 查看已注册组件，通常支持 `response_format: "json"` |
| `widgetjs_get_deployed_widgets` | 查看普通已部署组件及实例信息 |
| `widgetjs_add_widget` | 添加组件；`widgetName` 为完整身份，`deployMode` 使用工具支持的模式 |
| `widgetjs_screenshot_widget` | 截图；`widgetName` 和可写的绝对 `savePath` 必填 |

工具缺失时检查宿主是否运行、当前环境是否已连接 Widget.js MCP。只有在用户要求配置或任务确需建立连接时，按该客户端实际配置方式处理；保留已有服务设置。工具前缀和调用方式由当前环境决定。

### 2. 确认窗口已运行

从部署列表确认目标窗口存在。已注册但尚未运行的普通组件，可在任务授权范围内通过添加工具启动；宿主工具自身可能显示添加确认框，以其返回结果判断成功或取消，再查询部署状态。取消后停止该次部署，不重复弹框。

壁纸组件使用独立的 `DesktopApi` 部署与生命周期，见 [10-desktop-api.md](./10-desktop-api.md)。不要假定普通部署列表或按名称截图的工具支持壁纸窗口；以工具实际返回和宿主实现为准。

### 3. 保存并同步路径

准备项目内的输出目录，例如 `public/preview/`，调用截图工具：

```json
{
  "widgetName": "cn.example.widgets.clock",
  "savePath": "C:/work/example/public/preview/preview-clock.png"
}
```

路径是示例，应替换为当前项目的绝对路径。成功后检查 PNG 存在且非空，并查看图像是否为预期组件。

将组件声明中的 `previewImage` 更新为 `/preview/preview-clock.png`。若仓库维护 `public/widget.json`，同步对应组件项；若清单由构建生成，则更新源声明并按现有流程重新生成。保留其他字段。用户要求更新同一路径的图片时仍执行截图，不因字段未变化而跳过。

完成条件：截图内容正确、声明与清单路径一致、预览资源可访问。汇报保存位置、修改文件和验证结果。

## 预览图展示

处理缩略图 UI 时区分两个阶段：解析图片 URL，以及浏览器下载/解码图片。URL 已返回不代表图片已加载。

- 用固定高度或固定宽高比保留预览区域。图片、Loading 与失败占位共用该区域，不在纵向流中相互顶开。
- 图片状态按实际 URL 关联；新 URL 不能沿用旧 URL 的成功或失败状态。异步解析结果也要忽略已取消请求。
- `load` 后只显示图片；`error` 后只显示失败占位并移除破图元素，避免浏览器的破图图标和 `alt` 文本叠加。
- 对缓存图片检查 `img.complete && img.naturalWidth > 0`。`complete` 单独为真也可能代表失败。回调应稳定，重复报告相同 URL 和状态时不再产生新状态对象。
- 同一 URL 的已加载图片不必因列表返回新对象而重新显示 Loading。URL 缺失或解析失败时清理失效资源，不拼出 `null/xxx`、`undefined/xxx` 之类的地址。

使用 `react-medium-image-zoom` 时，库会给内部内容设置 `visibility: visible`；仅在祖先元素上设置 `visibility: hidden` 不能保证隐藏子图。加载阶段可在外层使用 `opacity: 0` 并设置 `inert`，保持尺寸可测量且不可交互；失败时卸载图片。给 `<img>` 本身添加 `aria-hidden` 可能使库忽略该图。

该库的放大 dialog 通过 Portal 挂载到 `body` 并使用 `showModal()`，位于浏览器顶层。保留这一机制，在弹窗内部明确遮罩、图片和关闭按钮的顺序；在 Electron 中为放大弹窗及其交互区域设置 `-webkit-app-region: no-drag`，避免标题栏拖拽区域干扰操作。不要用提高缩略图卡片层级代替检查放大弹窗。

验证与本次修改相关的场景：慢速成功、缓存完成、失败、相同 URL 列表刷新、URL 替换，以及放大/关闭。检查实际画面和加载前后的位置尺寸；只检查 DOM 中有无 `<img>` 不能证明没有闪烁或占位叠加。
