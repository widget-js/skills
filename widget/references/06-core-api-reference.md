# `@widget-js/core` API Reference

本页是 core 公开 API 索引，具体导出与签名以项目已安装 SDK 的类型或工作区源码为准。涉及模型、配置类型、主题或工具函数时读取 [07-core-models-utils.md](./07-core-models-utils.md)；桌面壁纸、桌面文件或原生图标操作读取 [10-desktop-api.md](./10-desktop-api.md)；授权列表、撤销及宿主权限管理读取 [11-permission-management.md](./11-permission-management.md)。

## 使用规则

```ts
import { StorageApi, BrowserWindowApi } from '@widget-js/core'

await StorageApi.set('city', 'Shanghai')
await BrowserWindowApi.setSize(420, 280)
```

- API 是已实例化的单例，不要 `new StorageApi()`。
- 除 `WidgetDataApi` 的浏览器存储逻辑和少数带浏览器 fallback 的方法外，这些 API 依赖 Widget.js 宿主注入的 Electron bridge；普通网页中不可假定可用。
- Promise 方法在顺序、结果或错误重要时必须 `await`。
- 文件访问权限使用 `FileApi.requestPermission`；申请流程和 `PERMISSION_DENIED` 处理见 [05-file-permission.md](./05-file-permission.md)。
- 监听事件通过宿主事件机制完成；常量值列于“事件常量”。不要把事件常量当成方法。
- 优先使用未废弃 API。源码标记 `deprecated` 的成员列于文末。

## API 索引

### 应用与窗口

`AppApi`

```ts
setConfig(key: string, value: string | number | boolean): Promise<any>
getConfig<T extends string | number | boolean>(key: string, defaultValue: T): Promise<T>
getVersion(type?: 'app' | 'electron' | 'chrome' | 'node' | 'v8'): Promise<string>
getRuntimeInfo(): Promise<AppRuntimeInfo>
getPreloadPath(): Promise<string>
getAppPath(): Promise<string>
getIconFile(): Promise<string>
showAppWindow(route: string | AppRoutes, options?: BrowserWindowOptions): Promise<void>
isWindowsStore(): Promise<boolean>
getLanguageCode(): Promise<string>
setLanguageCode(code: LanguageCode): Promise<void>
setProxy(config: ProxyConfig): Promise<void>
getProxy(): Promise<ProxyConfig>
setThemeCSS(css: string): Promise<void>
getThemeCSS(): Promise<string>
setDevMode(enable: boolean): Promise<void>
getDevMode(): Promise<boolean>
getGridCellSize(): Promise<number>
setGridCellSize(size: number): Promise<void>
getMcpServerInfo(): Promise<McpServerInfo | null>
exit(): Promise<void>
```

内置 `AppRoutes`：`/widget/search`、`/widget/package`、`/setting/common`、`/setting/theme`、`/setting/ai`、`/setting/proxy`、`/setting/info`、`/setting/permissions`、`/user/profile`。当前 `AppRoutes` 是字符串联合类型；打开权限管理使用 `AppApi.showAppWindow('/setting/permissions')`。`showAppWindow` 也接受其他字符串路由。

`BrowserWindowApi` 控制当前窗口。桌面型 widget 不支持移动、缩放、最大化、最小化等窗口操作。

```ts
show(): Promise<void>; showInactive(): Promise<void>; hide(): Promise<void>; close(): Promise<void>
focus(): Promise<void>; blur(): Promise<void>; isFocused(): Promise<boolean>; isVisible(): Promise<boolean>
minimize(): Promise<void>; restore(): Promise<void>; maximize(): Promise<void>; unmaximize(): Promise<void>
isMinimized(): Promise<boolean>; isMaximized(): Promise<boolean>
center(): Promise<void>; moveTop(): Promise<void>; reload(): Promise<void>; openDevTools(): Promise<void>
setSize(width: number, height: number, animate?: boolean): Promise<void>
getSize(): Promise<number[]>; setMinimumSize(width: number, height: number): Promise<void>
getMinimumSize(): Promise<number[]>; setMaximumSize(width: number, height: number): Promise<void>
getMaximumSize(): Promise<number[]>; setBounds(bounds: Partial<Rectangle>, animate: boolean): Promise<void>
getBounds(): Promise<Rectangle>; setPosition(options: SetPositionOptions): Promise<void>
getPosition(): Promise<Position>; alignToScreen(align: AlignPosition): Promise<void>
setResizable(value: boolean): Promise<void>; isResizable(): Promise<boolean>
setMovable(value: boolean): Promise<void>; setAlwaysOnTop(value: boolean): Promise<void>
isAlwaysOnTop(): Promise<boolean>; setHasShadow(value: boolean): Promise<void>
setIgnoreMouseEvent(ignore: boolean): Promise<void>; setSkipTaskbar(skip: boolean): Promise<void>
startDraggingWindow(): Promise<void>; stopDraggingWindow(): Promise<void>; isDraggingWindow(): Promise<boolean>
setZoomLevel(level: number): Promise<void>; setZoomFactor(factor: number): Promise<void>
setProxy(config: ProxyConfig): Promise<void>; getProxy(): Promise<ProxyConfig | undefined>
setNoActivate(): Promise<void>; setBackgroundThrottling(enabled: boolean): Promise<void>
getBackgroundThrottling(): Promise<boolean>
openUrl(url: string, options?: BrowserWindowOptions): Promise<void>; existsByUrl(url: string): Promise<boolean>
```

`AlignPosition` 为 `top-left | top-center | top-right | bottom-left | bottom-center | bottom-right`。`SetPositionOptions` 可传 `x`、`y`、`animation`（动画仅 macOS）。源码实现中还有 `setup(options: SetupOptions)`，但当前公开单例类型 `IBrowserWindowApi` 未声明它，因此不要在类型安全的新代码中调用。

### 组件与组件包

`WidgetApi`

```ts
registerWidgets(widgets: Widget[]): Promise<void>
getWidgets(): Promise<Widget[]>; getWidget(name: string): Promise<Widget>
openConfigPage(id?: string): Promise<void>; openConfigPageByName(name: string): Promise<void>
reload(id?: string): Promise<void>; restartWidgets(mode?: DeployMode): Promise<void>
upgradePackage(packageName: string): Promise<void>
setMouseDraggable(draggable: boolean): Promise<void> // 仅 DeployMode.OVERLAP
setIgnoreMouseEvents(widgetId: string, ignore: boolean): Promise<void>
isIgnoreMouseEvents(widgetId?: string): Promise<boolean>
updateSyncInfo(): Promise<void>; getSyncInfo(widgetName?: string): Promise<WidgetSyncInfo | null>
```

`WidgetPackageApi`

```ts
install(widgetPackage: WidgetPackage | string): Promise<void>
uninstall(widgetPackage: WidgetPackage | string, clearData?: boolean): Promise<void>
clearData(widgetPackage: WidgetPackage | string): Promise<void>
upgrade(packageName: string, remote: RemotePackageUrlInfo): Promise<void>
getPackage(name: string): Promise<WidgetPackage | undefined>
getPackages(): Promise<WidgetPackage[]>
getIndexUrl(packageName: string): Promise<string | null>
getEntryUrl(packageName: string): Promise<string | null>
```

`DeployedWidgetApi`

```ts
addWidget(options: AddWidgetOption): Promise<Widget[]>
removeDeployedWidget(id?: string): Promise<void>
removeDeployedWidgetByName(name: string): Promise<DeployedWidget[]>
getDeployedWidget(id: string): Promise<DeployedWidget>
getDeployedWidgets(name?: string): Promise<DeployedWidget[]>
openDevTools(id: string): Promise<void>
registerActiveShortcut(id: string, shortcut: string): Promise<boolean>
setProxy(id: string, proxy: string): Promise<boolean>
setSize(widgetId: string, width: number, height: number): Promise<void>
createDesktopShortcut(widgetName: string): Promise<boolean>
```

`AddWidgetOption` 必填 `widgetName: string` 和 `deployMode: DeployMode`；可选 `widgetTitle`、`packageJsonUrl`、`hostname`。壁纸组件通过 `DesktopApi.setWallpaperWidget` 设置，不走普通组件的 `addWidget`。

### 桌面与权限管理

`DesktopApi`（原 `WallpaperApi` 已更名）：

```ts
requestPermission(request: DesktopPermissionRequest): Promise<DesktopPermissionResult>
setWallpaper(filePath: string): Promise<void>
setWallpaperWidget(options: WallpaperDeployOptions): Promise<WallpaperState>
readDesktopFiles(options?: ReadDirOptions): Promise<SystemFile | undefined>
setDesktopIconsVisible(visible: boolean): Promise<void>
close(widgetName?: string): Promise<WallpaperState>
getState(): Promise<WallpaperState>; getEnvironment(): Promise<WallpaperEnvironment>
ready(): Promise<void>; openConfigPage(): Promise<void>; openDevTools(widgetName: string): Promise<void>
onStateChanged(callback: (state: WallpaperState) => void): () => void
onEnvironmentChanged(callback: (state: WallpaperEnvironment) => void): () => void
```

设置本地图片壁纸前申请 `PERMISSION_SET_WALLPAPER`；设置或关闭壁纸组件前申请 `PERMISSION_SET_WALLPAPER_WIDGET`。`requestPermission` 仅传 `{ action }`；结果常量为 `RESULT_DENY/RESULT_ALLOW_ONCE/RESULT_ALLOW`。桌面目录接口返回文件元数据，文件内容仍经 `FileApi` 读取。壁纸页面的可用接口、事件订阅与完整示例见 [10-desktop-api.md](./10-desktop-api.md)。

`PermissionApi` 仅供宿主受信任的权限管理页面使用：

```ts
getPermissions(): Promise<PermissionGrant[]>
revokePermission(id: string): Promise<void>
```

普通组件通过 `FileApi` 或 `DesktopApi` 申请自身操作权限；需要用户管理授权时打开 `/setting/permissions`，不直接调用 `PermissionApi`。管理页限制、授权类型与持久化行为见 [11-permission-management.md](./11-permission-management.md)。

### 数据、文件与网络

`StorageApi`（`StoreApi` 是同实现的兼容别名）：

```ts
get<T extends string | number | boolean>(key: string, defaultValue?: T): Promise<T | null>
set(key: string, value: string | number | boolean | object): Promise<string>
getObject<T>(key: string, defaultValue?: T): Promise<T | undefined>
delete(key: string): Promise<void>
encryptString(value: string): Promise<string>; decryptString(value: string): Promise<string>
encryptSet(key: string, value: string): Promise<string>; decryptGet(key: string, defaultValue?: string): Promise<string | undefined>
```

`WidgetDataApi` 是已废弃的浏览器 LocalForage 封装：`save`、`saveByName`、`find`、`findByName`、`getStore`。新代码优先使用 `StorageApi`；仅维护旧的浏览器端 widget 数据时使用它。

`FileApi`

```ts
requestPermission(request: FilePermissionRequest): Promise<FilePermissionResult>
readDirectory(path: string, options?: ReadDirOptions): Promise<SystemFile | undefined>
isDirectory(path: string): Promise<boolean>; exists(path: string): Promise<boolean>
getFileInfo(path: string): Promise<SystemFile | undefined>; getMimeType(path: string): Promise<FileTypeResult>
readFile(path: string): Promise<string> // 返回 base64，而非 UTF-8 文本
delete(path: string): Promise<boolean>; move(from: string, to: string): Promise<string>
trashItem(path: string): Promise<void>; openPath(path: string): Promise<void>
showItemInFolder(path: string): Promise<void>; getDocumentFolder(childPath?: string): Promise<string>
getPictureMetadata(path: string): Promise<Metadata>; extractIcon(path: string, size?: number): Promise<string>
readShortcutLink(path: string): Promise<ShortcutDetails>
downloadUrl(options: DownloadUrlOptions): Promise<string>
```

权限常量：`PERMISSION_READ`、`PERMISSION_WRITE`、`SCOPE_FILE`、`SCOPE_DIRECTORY`、`RESULT_ALLOW_ONCE`、`RESULT_DENY`、`RESULT_ALLOW`。

`FilePermissionRequest` 必填 `action`、`scope`、`path`，可选 `widgetId/widgetName`；宿主根据真实调用者确定授权身份。`readFile` 只接收路径并返回 base64；授权范围和目录选项见 [05-file-permission.md](./05-file-permission.md)。

`HttpApi.get(url, params?)` 与 `HttpApi.post(url, data?)` 均返回 `Promise<string>`。

### 系统交互

- `ClipboardApi`: `getSelectedText()`、`getText()`、`writeText(text)`。
- `DialogApi`: `pickFile(extensions?)`、`pickFolder()`；取消时返回 `undefined`。
- `DeviceApi`: `getCursorScreenPoint()`、`sendCtrlV()`、`isAllKeyReleased()`、`isCapsLockOn()`、`getDisplayNearestPoint(point)`、`getAllDisplays()`、`getPrimaryDisplay()`。
- `SystemApi`: `getWallpaper()`、`getInfo(valuesObject)`、`getUptime()`、`launchStoreDetailsPage(storeId?)`、`launchWindowsSettings(uri)`。
- `ProcessApi`: `getBlinkMemoryInfo()`、`getHeapStatistics()`、`getProcessMemoryInfo()`、`getSystemVersion()`。
- `MouseApi`: `createHotspot(rect)`、`removeHotspot()`。
- `ShortcutApi`: `register(shortcut): Promise<boolean>`、`unregister(shortcut): void`。
- `LogApi`: `info`、`error`、`warn`、`log`、`json`；日志保存到用户 Documents 下的 widgets 日志目录。

### 通知、菜单、托盘、广播与用户

`NotificationApi`: `send(AppNotification)`、`hide()`、`success(message,duration?)`、`error(...)`、`warning(...)`、`info(...)`、`reminder(option)`。实现类还公开 `call`、`countdown`、`advanceCountdown`；优先使用接口中稳定的方法，除非用户明确需要这些通知形态。

`MenuApi`: `addContextMenuItem(items)`、`removeContextMenuItem(ids)`、`showMenu({menuItems,x?,y?})`。菜单项 `WidgetMenuItem` 支持 `normal | separator | submenu | checkbox | radio`，最多两层。`addMenuItem/removeMenuItem` 已废弃。

`TrayApi`: `setTray({image,tooltip?})`、`removeTray()`、`displayBalloon(options)`、`removeBalloon()`、`setContextMenu(items)`、`closeContextMenu()`、`popUpContextMenu(items,position?)`、`isDestroyed()`、`getBounds()`、`focus()`。图标路径相对 public/static 根目录，推荐以 `/` 开头。

`BroadcastApi`: `send(event)`、`register(...eventNames)`、`unregister(...eventNames)`。发送载荷使用 `new BroadcastEvent({ event, payload })`。

`UserApi`: `login(session)`、`logout()`、`getUser()`、`updateSession(session)`、`getSession()`、`updateUser(user)`；会用到 Supabase 的 `AuthSession/AuthUser` 类型。

`AiApi`: `addConfig`、`deleteConfig`、`updateConfig`、`getConfigList`、`setConfigList`、`getConfig`；`AiConfig` 包含 `id/model/apiKey/apiBaseUrl`，不得在日志、响应或源码中泄露真实 `apiKey`。

## 事件常量

- 使用 `ElectronApi.addIpcListener(eventKey, callback)` 注册宿主 IPC 事件，使用 `ElectronApi.removeIpcListener(eventKey)` 移除。组件卸载时应清理监听器。事件名引用 SDK 导出的常量。
- `DesktopApi` 优先使用 `onStateChanged/onEnvironmentChanged`，卸载时调用返回的取消订阅函数；底层事件常量为根入口导出的 `WALLPAPER_STATE_EVENT/WALLPAPER_ENVIRONMENT_EVENT`。
- `WidgetApi`: `EVENT_DATA_CHANGED`、`EVENT_EDIT_DESKTOP_WIDGETS`、`EVENT_WIDGET_REMOVED`
- `WidgetPackageApi`: `EVENT_PACKAGE_UPGRADE`、`EVENT_PACKAGE_INSTALLED`、`EVENT_PACKAGE_UNINSTALLED`
- `NotificationApi`: `CONFIRM`、`CANCEL`、`HIDE`
- `MenuApi`: `ITEM_CLICK`
- `ShortcutApi`: 快捷键触发事件常量
- `MouseApi`: 热区事件常量
- `AppApi`、`BrowserWindowApi`、`UserApi`、`TrayApi`、`AiApi` 也把各自事件/常量合并到单例上；具体字符串应引用导出常量，不要硬编码。

```ts
import { ElectronApi, WidgetApi } from '@widget-js/core'

const event = WidgetApi.EVENT_WIDGET_REMOVED
await ElectronApi.addIpcListener(event, (_event, widgetId) => {
  console.info('removed', widgetId)
})

// 组件卸载时
await ElectronApi.removeIpcListener(event)
```

`BaseApi` 与 `Channel` 也从根入口导出，但主要供 core 内部桥接实现使用。普通 widget 应调用上面的具体 API，不要自行拼 channel 或继承 `BaseApi`，除非正在扩展宿主协议。

## 废弃项

新代码避免：`AppApi.openAddWidgetWindow/openSettingWindow/openCheckUpdateWindow/openWidgetManagerWindow/openWidgetPackageManagerWindow/openRuntimeInfoWindow`（改用 `showAppWindow`）；`WidgetApi.registerWidgetPackage/getWidgetPackage/getWidgetPackages/getWidgetPackageUrl`；`DeployedWidgetApi.openConfigPage`；`DesktopApi.deploy`（改用 `setWallpaperWidget`，仍需授权）；`MenuApi.addMenuItem/removeMenuItem`；整个 `WidgetDataApi`。

## 最小示例

```ts
import { DialogApi, FileApi, NotificationApi } from '@widget-js/core'

const path = await DialogApi.pickFile(['png', 'jpg'])
if (path) {
  const permission = await FileApi.requestPermission({
    action: FileApi.PERMISSION_READ,
    scope: FileApi.SCOPE_FILE,
    path,
  })
  if (permission !== FileApi.RESULT_DENY) {
    const base64 = await FileApi.readFile(path)
    await NotificationApi.success(`读取完成：${base64.length} bytes(base64)`)
  }
}
```

