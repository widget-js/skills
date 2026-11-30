# 10 · DesktopApi 与桌面壁纸

在设置系统图片壁纸、开发网页壁纸、列出桌面文件或控制原生桌面图标时阅读。本手册依据当前 core 与 Electron 实现；先确认实际安装的 SDK 导出 `DesktopApi`、`WallpaperWidget`，宿主也实现对应接口，不据此推断某个 npm 版本已发布。

React 页面用 `useDesktopPermission()` 管理授权按钮的请求状态、结果和异常，示例见 [React 权限申请 hooks](08-react-api-reference.md#权限申请-hooks)；本页说明桌面操作本身及其运行边界。

## 从 WallpaperApi 迁移

将 `WallpaperApi` 导入和调用改为 `DesktopApi`。新代码使用 `setWallpaperWidget()`；`DesktopApi.deploy()` 是已弃用的兼容别名，也要申请壁纸组件权限。`WallpaperState`、`WallpaperEnvironment`、`WallpaperDeployOptions` 类型名和 `WALLPAPER_STATE_EVENT`、`WALLPAPER_ENVIRONMENT_EVENT` 常量名保留，IPC 使用 `Channel.DESKTOP`。业务代码通过 SDK 调用，不硬编码旧 channel。

| 能力 | 方法 | 当前权限要求 |
|---|---|---|
| 系统图片壁纸 | `setWallpaper(filePath)` | `set-wallpaper` |
| 启用网页壁纸 | `setWallpaperWidget({ widgetName, packageJsonUrl? })` | `set-wallpaper-widget` |
| 关闭网页壁纸 | `close(widgetName?)` | `set-wallpaper-widget` |
| 列出桌面文件元数据 | `readDesktopFiles(options?)` | 无需额外申请 |
| 原生桌面图标显隐 | `setDesktopIconsVisible(visible)` | 无需额外申请 |

当前图片壁纸、网页壁纸和原生图标控制依赖 Windows；网页壁纸只占用主屏，同一时间运行一个。桌面授权与 `FileApi` 的路径读写授权相互独立。

## 申请后执行

`requestPermission({ action })` 在已有持续授权时直接返回 `allow`，否则由宿主打开授权对话框；调用方不传身份或指定授权结果。两个 action 分别授权，获得其中一个不会获得另一个。

| 常量 | 返回值 | 含义 |
|---|---|---|
| `DesktopApi.RESULT_DENY` | `'deny'` | 停止当前操作；没有新增授权 |
| `DesktopApi.RESULT_ALLOW_ONCE` | `'allow-once'` | 下一次受该 action 保护的调用消耗一次授权 |
| `DesktopApi.RESULT_ALLOW` | `'allow'` | 稳定组件身份持久有效；未注册窗口仅当前会话有效 |

授权身份来自实际 IPC 发送窗口。设置图片的授权按调用者和 action 保存，不绑定某一图片路径；它不会授予读取图片内容的 `FileApi` 权限。会话和撤销规则见 [权限管理](11-permission-management.md)。

```ts
import { DesktopApi } from '@widget-js/core'

export async function setPicture(filePath: string) {
  const result = await DesktopApi.requestPermission({
    action: DesktopApi.PERMISSION_SET_WALLPAPER,
  })
  switch (result) {
    case DesktopApi.RESULT_DENY:
      return
    case DesktopApi.RESULT_ALLOW_ONCE:
    case DesktopApi.RESULT_ALLOW:
      await DesktopApi.setWallpaper(filePath)
  }
}

export async function enableWallpaper(widgetName: string) {
  const result = await DesktopApi.requestPermission({
    action: DesktopApi.PERMISSION_SET_WALLPAPER_WIDGET,
  })
  if (result === DesktopApi.RESULT_DENY) return
  const state = await DesktopApi.setWallpaperWidget({ widgetName })
  if (state.status === 'error') throw new Error(state.error || '壁纸启用失败')
  return state
}
```

`filePath` 是已存在的本地图片绝对路径，例如由文件选择器返回的路径；URL、`file://` URL 和项目内相对资源地址不能直接传入。宿主解析真实路径、确认是文件并交给系统设置；此操作本身不再额外要求 `FileApi` 读权限。组件若还要读取或预览文件内容，走自己的文件授权流程。

拒绝后结束当前操作，不循环弹窗。授权可能已被撤销；捕获调用异常并向用户反馈，缺少授权时宿主抛出含 `PERMISSION_DENIED` 的错误。单次授权在操作执行前消耗，后续操作失败也不保证退还。

关闭时同样先申请 `PERMISSION_SET_WALLPAPER_WIDGET`，通过后调用 `await DesktopApi.close(widgetName)`。带名称只关闭匹配的当前壁纸，避免旧卡片误关替换后的壁纸；省略名称关闭当前壁纸。一次性启用授权已经被消耗，关闭需重新申请。图片壁纸设置成功后，宿主会结束对应的活动网页壁纸并清除其恢复选择。

## 声明与运行网页壁纸

使用专用 `WallpaperWidget`，它自动设置 `supportDeployMode: DeployMode.WALLPAPER` 和由宿主决定的尺寸：

```ts
import { WallpaperWidget } from '@widget-js/core'

export const wallpaper = new WallpaperWidget({
  name: 'cn.example.wallpaper.scene',
  lang: 'zh-CN',
  title: { 'zh-CN': '场景壁纸' },
  description: { 'zh-CN': '交互桌面场景' },
  path: '/wallpaper',
  previewImage: '/preview.png',
  keywords: [],
  configPage: { path: '/settings', width: 720, height: 600 },
})
```

将它加入组件包的 `widgets`，实现对应页面路由并随包发布资源。宿主要求部署模式**恰好**是 `DeployMode.WALLPAPER`，不能将其与普通桌面或悬浮模式组合。通过 `DesktopApi` 启用；`DeployedWidgetApi.addWidget()` 不接受壁纸部署。`packageJsonUrl` 可用于尚未安装组件的包安装来源，已注册组件通常只传 `widgetName`。

壁纸页面在必要图片、模型等资源和事件处理器就绪后调用 `await DesktopApi.ready()`。只有当前壁纸能报告就绪；页面 ready 与原生挂载都完成才进入运行状态。兼容普通浏览器预览时，先用 `ElectronUtils.hasElectronApi()` 判断是否连接宿主。

`getState()` 返回 `{ status, widgetName?, error?, recoveryAttempts, revision }`；status 为 `idle | loading | running | recovering | error`。部署过程可能返回 error 状态而不抛异常，因此同时检查返回状态和调用异常。监听与初始快照并用时以 `revision` 避免旧快照覆盖新事件：

```ts
import type { WallpaperState } from '@widget-js/core'
import { DesktopApi } from '@widget-js/core'

let revision = -1
function applyState(state: WallpaperState) {
  if (state.revision < revision) return
  revision = state.revision
  console.log(state.status, state.widgetName, state.error)
}
const unsubscribe = DesktopApi.onStateChanged(applyState)
applyState(await DesktopApi.getState())
// 页面卸载时调用 unsubscribe()。
```

壁纸专用 preload 允许 `ready`、`getState`、`getEnvironment`、`openConfigPage`、`readDesktopFiles`、`setDesktopIconsVisible` 及状态/环境订阅。壁纸页不能申请部署权限、设置/关闭壁纸或调用任意宿主 API；启用和关闭操作放在普通组件页面或管理界面。不要给壁纸页套用依赖普通组件 IPC 的初始化流程。

`getEnvironment()` 与 `onEnvironmentChanged()` 提供 `locked`、`suspended`、`displayOff`、`fullscreen`；页面据此暂停动画、视频或音频，并在卸载时取消订阅。壁纸接收鼠标移动和左键，不提供键盘输入、滚轮或右键交互。

## 壁纸设置窗口

壁纸里调用 `await DesktopApi.openConfigPage()` 打开当前壁纸声明的设置窗口；该方法只接受当前壁纸调用者。优先声明 `configPage`，旧 `configPagePath` 仅作回退。需要输入、滚动的配置界面放在此窗口。

设置窗口与壁纸使用同一个包的持久化分区；页面来源也相同时，可用 localStorage 和 `storage` 事件同步设置。首次加载主动读值，更新时校验数据，卸载移除监听器。普通浏览器预览不与 Electron 共享该存储。

## 桌面文件与原生图标

```ts
import { DesktopApi } from '@widget-js/core'

const desktop = await DesktopApi.readDesktopFiles({ deep: 1, dot: false })
for (const entry of desktop?.children ?? []) {
  console.log(entry.name, entry.absolutePath, entry.isDirectory)
}
await DesktopApi.setDesktopIconsVisible(false)
// 用户选择显示图标时：
await DesktopApi.setDesktopIconsVisible(true)
```

返回值是桌面根 `SystemFile | undefined`，不是文件数组；文件条目位于 `children`。这只列元数据，不返回内容，不创建文件读取授权。`deep` 默认为 1，可传 1–3；支持相对桌面目录的 `pattern`、`ignore`、`onlyFiles`、`onlyDirectories`、`dot`。宿主限制根目录并阻止符号链接遍历到桌面外；不能用 pattern 指定其他绝对路径或 `..`。

普通组件需要读取内容时，使用 `FileApi.requestPermission` 与 `FileApi.readFile`，见 [文件权限](05-file-permission.md)。壁纸专用 preload 本身不开放 `FileApi`；壁纸中的桌面列表功能不要假定可直接读取文件内容。

有源码时核对：core 的 `src/api/DesktopApi.ts`、`src/api/interface/IDesktopApi.ts`、`src/model/Widget.ts`；Electron 的 `src/ipc/channel/DesktopChannelHandler.ts`、`src/manager/WallpaperManager.ts` 和 `wallpaper-preload.cjs`。这些是源码位置提示，不是安装本技能所需的文件依赖。
