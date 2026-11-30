# `@widget-js/core` Models, Types and Utilities

本页覆盖 core 根入口公开导出的模型、类型和工具，具体字段以项目已安装 SDK 的类型或工作区源码为准。需要调用宿主能力时读取 [06-core-api-reference.md](./06-core-api-reference.md)。导入来自包根入口：

```ts
import { Widget, WidgetPackage, DeployMode, WidgetParams } from '@widget-js/core'
```

## 核心模型

- `Page`：页面基础模型，承载 `name`、URL/入口、窗口尺寸与页面选项；`Widget` 继承它。
- `Widget`：组件定义。常用构造参数是符合 `IWidgetOptions` 的对象；包含名称、标题、尺寸、部署方式、配置页等元数据。用项目中已有 widget 定义作字段基线，不凭印象造字段。
- `BackgroundWidget`：后台型 widget，继承 `Widget`，不要求普通窗口的宽高字段。
- `WallpaperWidget`：专用桌面壁纸页面，构造参数为 `IWallpaperWidgetOptions`，不传宽高、最小/最大尺寸或 `supportDeployMode`；由模型固定为 `DeployMode.WALLPAPER`，显示尺寸由宿主提供。声明与生命周期见 [10-desktop-api.md](./10-desktop-api.md)。
- `WidgetPackage`：组件包元数据，支持本地/远程 URL 信息、版本、入口、widgets 列表与开发配置；静态解析方法会把普通对象恢复成类实例。
- `DeployedPage` / `DeployedWidget`：已部署实例，包含实例 ID、位置、状态与 Widget 信息。
- `WidgetData`：旧版浏览器数据模型，与已废弃的 `WidgetDataApi` 配套。
- `WidgetParams`：组件运行参数解析/序列化模型，含主题模式等参数。
- `WidgetTheme` / `DefaultWidgetTheme`：已废弃的旧主题模型及默认值；新主题使用 `AppTheme`，迁移见 [09-widget-theme.md](./09-widget-theme.md)。
- `AppTheme`：应用级主题模型；`DefaultThemeDark`、`DefaultThemeLight`、`DefaultTheme` 可作为基线。
- `AppNotification` / `AppReminderNotification`：通知对象，传给 `NotificationApi.send/reminder`。
- `BroadcastEvent`：跨组件广播对象，结构为事件名与 payload。
- `WebSocketEvent`：WebSocket 事件模型；事件类别见 `WebSocketEventType`。
- `SocialInfo`：社交信息模型；链接结构为 `SocialLink`。

### 组件字段与能力

- 元数据直接使用 `IWidgetOptions` 的 `name/title/description/lang/path/previewImage/keywords` 等字段；自定义简单值放入 `meta: MetaInfo`。
- 配置页使用 `configPage: { path, ...windowOptions }`，类型为 `IWidgetConfigPage`；旧 `configPagePath` 已废弃。窗口选项不接受自定义 `partition`，`widget.isConfigurable()` 同时识别新旧配置字段。
- 部署能力使用 `supportDeployMode` 位标志及 `isSupportNormal/isSupportOverlap/isSupportBackground/isSupportTray/isSupportWallpaper` 方法；当前默认支持 `NORMAL | OVERLAP`。这些字段不包装为 `metadata/config/capabilities` 对象。
- 普通组件定义中的 `width/height` 及最小/最大尺寸是网格数量；运行时像素尺寸从 `WidgetParams.widthPx/heightPx` 或窗口接口获取。
- 壁纸使用独立 `WallpaperWidget`；后台无界面任务使用 `BackgroundWidget`。壁纸部署参数 `WallpaperDeployOptions` 只需 `widgetName`，可选 `packageJsonUrl`。

## 关键枚举与联合类型

- `DeployMode`：`NORMAL`、`OVERLAP`、`BACKGROUND`、`TRAY`、`WALLPAPER` 等部署模式。专用壁纸仅用 `WALLPAPER`；普通组件按所需能力组合位标志。
- `HostedMode`：已废弃的托管枚举，迁移使用 `DeployMode`；两者的 `WALLPAPER` 数值不同，不能直接复用旧值。
- `ThemeMode`：主题模式。
- `WidgetKeyword`：widget 关键字枚举。
- `NotificationType` / `NotificationSize`：通知类型与尺寸。
- `Gravity`：布局/吸附方向。
- `LanguageCode`：受支持语言代码；`LanguageMap` 提供语言映射。
- `WidgetPermission`：组件声明中的权限联合类型；文件与桌面操作仍通过各自 API 申请运行时授权。
- `AppRoutes`、`AlignPosition`：见 API 手册对应章节；当前 `AppRoutes` 为字符串联合类型，权限管理路由为 `/setting/permissions`。
- `FilePermissionAction/Scope/Result`、`FilePermissionRequest`：文件授权参数，见 [05-file-permission.md](./05-file-permission.md)。
- `DesktopPermissionAction/Result`、`DesktopPermissionRequest`：桌面授权参数，见 [10-desktop-api.md](./10-desktop-api.md)。
- `PermissionLifetime`、`PermissionGrant`、`FilePermissionGrant`、`DesktopPermissionGrant`：宿主权限管理页的授权视图类型，见 [11-permission-management.md](./11-permission-management.md)。

## 常用结构类型

- 几何与屏幕：`Point {x,y}`、`Position`、`Rectangle {x,y,width,height}`、`Size`、`Display`。
- 窗口：`BrowserWindowOptions`、`SetPositionOptions`、`SetupOptions`。
- 网络：`ProxyConfig`、`HandlerDetails`。
- 文件：`SystemFile`、`ReadDirOptions`、`DownloadUrlOptions`、`Metadata`、`ShortcutDetails`。
- 壁纸：`IWallpaperWidgetOptions`、`WallpaperDeployOptions`、`WallpaperState`、`WallpaperEnvironment`。
- 普通组件部署：`AddWidgetOption` 必填 `widgetName` 与 `deployMode`，可选 `widgetTitle/packageJsonUrl/hostname`。
- 运行状态：`AppRuntimeInfo`、`McpServerInfo`、`BlinkMemoryInfo`、`HeapStatistics`、`ProcessMemoryInfo`。
- 同步与包：`WidgetSyncInfo`、`LocalPackageUrlInfo`、`RemotePackageUrlInfo`、`WidgetPackageOptions`、`DevOptions`。
- 通知：`InfoNotificationOption`、`ReminderNotificationOption`、`CountdownNotificationOption`、`CallNotificationOption`、`NotificationOption`。
- 托盘/菜单：`AddTrayOptions`、`DisplayBalloonOptions`、`WidgetMenuItem`、`ShowMenuOption`。

`systeminformation.ts` 还公开 CPU、内存、磁盘、网络、进程、Docker、图形、USB、音频、蓝牙等大量结果接口，以及 `SystemInfoResultMap/SystemInfoMethods`。仅在 `SystemApi.getInfo` 的强类型结果确有需要时引用对应类型，避免把整个类型目录加载进实现上下文。

## 工具与纯函数

- `GridRect` / `GridSystem`：桌面网格尺寸与坐标换算。
- `LanguageUtils`：语言代码匹配与标准化。
- `WidgetUtils`：Widget 相关转换/判断。
- `WidgetPackageUtils`：包 URL、路径与包信息辅助。
- `StringUtils`：字符串辅助。
- `FileUtils`：读取文本/JSON、选择并读取文件；`ReadTextOptions` 与 `PickedFile<T>` 为配套类型。编码、取消和权限边界及示例见 [12-developer-utils.md](./12-developer-utils.md)。
- `ElectronUtils.hasElectronApi()`：判断宿主 bridge 是否存在；编写网页 fallback 时使用。
- `AppProtocolUtils`：Widget.js 自定义协议 URL 辅助。
- `delay(ms)`：异步延时。
- `normalizeUrl(url, options?)`：URL 标准化。
- `parseQuery(search)` / `stringifyQuery(query)`：查询串解析与序列化。
- `encodeHash`、`encodeQueryValue`、`encodeQueryKey`、`encodePath`、`encodeParam`、`decode`：路由编码函数。

## 实现准则

1. 先从 `@widget-js/core` 根入口导入，避免依赖包内 `src/` 或 `dist/` 深路径。
2. 创建模型时优先复用仓库里同类 widget/package 的现有写法，因为构造器默认值和兼容字段比手写对象更可靠。
3. 需要模型方法时确认返回值是否已由 API 包装层恢复为实例；例如 `WidgetPackageApi.getPackage` 会解析单个包，`getPackages` 当前直接返回列表，需要实例方法时对列表项使用 `WidgetPackage.parseObject`。
4. 查询串使用 `parseQuery/stringifyQuery`，URL 使用 `normalizeUrl`，不要临时实现不同编码规则。
5. 面向宿主与普通浏览器双环境时，用 `ElectronUtils.hasElectronApi()` 分支，并给浏览器路径提供明确 fallback。

## 例子：注册 Widget

```ts
import { DeployMode, Widget, WidgetApi } from '@widget-js/core'

const clock = new Widget({
  name: 'com.example.clock',
  title: { 'zh-CN': '时钟', 'en-US': 'Clock' },
  description: { 'zh-CN': '桌面时钟', 'en-US': 'Desktop clock' },
  lang: 'zh-CN',
  width: 3,
  height: 2,
  supportDeployMode: DeployMode.OVERLAP,
  path: '/widgets/clock/index.html',
  previewImage: '/widgets/clock/preview.png',
  keywords: [],
})

await WidgetApi.registerWidgets([clock])
```

若当前版本构造器字段与示例不一致，以项目安装版本的 TypeScript 类型为准；不要用 `as any` 掩盖字段错误。

