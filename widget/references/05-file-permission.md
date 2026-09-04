# 05 · 文件权限请求（requestPermission）使用说明

本手册指导开发者在 Widget.js 组件中使用 `FileApi.requestPermission()` 向用户申请文件 / 文件夹的读写权限，以及如何优雅地处理权限异常、对话框回传和一次性 / 永久授权两种模式。

## 1. 为什么需要申请权限

Widget.js 运行在 Electron 沙箱中，**任何对用户真实文件系统的读写操作（`readFile`、`readDirectory`、`delete`、`trashItem`、`downloadUrl`、`move`、`getFileInfo`、`extractIcon`、`exists` 等）都会经过 `WidgetFileChannelHandler` 做权限前置校验**。如果当前组件尚未授权对应路径，主进程会直接抛出：

```ts
e.code === 'PERMISSION_DENIED'
// message: Permission denied: no write permission for file C:/xxx
```

因此组件代码必须先 `requestPermission`，再调用读写 API；推荐做法是捕获 `PERMISSION_DENIED` 错误后自动弹出申请。

> 例外：`showItemInFolder`、`openPath`（调系统资源管理器）、`getDocumentFolder`（组件私有目录）、`isDirectory`（若目录已被读权限覆盖时有效，否则仍要申请）等不直接读写文件内容的方法不会强制校验；详见下表。

### 方法 ↔ 所需权限映射表

| 方法 | 需申请的 action | scope（推荐显式传） | 说明 |
|---|---|---|---|
| `readFile` | `FileApi.PERMISSION_READ` | `SCOPE_FILE` | 读文件内容 |
| `getFileInfo` | `PERMISSION_READ` | `SCOPE_FILE` | 读文件元信息（mtime、size 等） |
| `getMimeType` / `getPictureMetadata` | `PERMISSION_READ` | `SCOPE_FILE` | 读媒体元信息 |
| `extractIcon` | `PERMISSION_READ` | `SCOPE_FILE` | 抽文件图标 |
| `readShortcutLink` | `PERMISSION_READ` | `SCOPE_FILE` | 读 `.lnk` 目标 |
| `readDirectory` | `PERMISSION_READ` | `SCOPE_DIRECTORY` | 列目录 |
| `isDirectory` | `PERMISSION_READ` | `SCOPE_DIRECTORY` | 判断路径是否目录 |
| `exists` | `PERMISSION_READ` | 可不传，自动解析 | 检查路径存在性 |
| `delete` | `PERMISSION_WRITE` | 可不传，自动解析 | 删除文件或空目录 |
| `trashItem` | `PERMISSION_WRITE` | 可不传，自动解析 | 扔进回收站 |
| `downloadUrl`（`savePath`） | `PERMISSION_WRITE` | `SCOPE_FILE` | 保存下载到指定文件 |
| `move` from | `PERMISSION_READ` | 可不传 | 读源路径 |
| `move` to | `PERMISSION_WRITE` | 可不传 | 写目标路径 |
| `showItemInFolder` / `openPath` | — | — | 调系统外壳，不强制校验 |
| `getDocumentFolder` | — | — | 组件私有目录，无需申请 |

## 2. 核心常量与枚举（全部挂在 `FileApi` 上）

直接 import `FileApi` 即可，无需单独 import 枚举：

```ts
import { FileApi } from '@widget-js/core'

FileApi.PERMISSION_READ   // 'read'
FileApi.PERMISSION_WRITE  // 'write'

FileApi.SCOPE_FILE        // 'file'
FileApi.SCOPE_DIRECTORY   // 'directory'

FileApi.RESULT_ALLOW_ONCE // 'allow-once'  本次操作生效一次，重启失效
FileApi.RESULT_DENY       // 'deny'         拒绝，不做任何事
FileApi.RESULT_ALLOW      // 'allow'        永久同意，写 SQLite 持久化
```

## 3. 四种申请场景

requestPermission 入参是 `{ action, scope, path, widgetId, widgetName }`，四种业务场景对应参数组合如下：

### 3.1 场景 ①：申请【文件】读取权限

```ts
const result = await FileApi.requestPermission({
  action: FileApi.PERMISSION_READ,
  scope: FileApi.SCOPE_FILE,
  path: 'C:/Users/Admin/Documents/report.pdf',
  widgetId: WidgetApi.widgetId,           // 组件实例 ID，供窗口层使用
  widgetName: WidgetApi.widget.name,      // 关键！授权 KEY 是 widgetName，相同组件名不同实例共享
})
```

### 3.2 场景 ②：申请【文件】写入权限

```ts
const result = await FileApi.requestPermission({
  action: FileApi.PERMISSION_WRITE,
  scope: FileApi.SCOPE_FILE,
  path: 'C:/Users/Admin/Desktop/导出.xlsx',
  widgetId: WidgetApi.widgetId,
  widgetName: WidgetApi.widget.name,
})
```

### 3.3 场景 ③：申请【文件夹】读取权限

```ts
const result = await FileApi.requestPermission({
  action: FileApi.PERMISSION_READ,
  scope: FileApi.SCOPE_DIRECTORY,
  path: 'C:/Users/Admin/Pictures/2024 旅行',
  widgetId: WidgetApi.widgetId,
  widgetName: WidgetApi.widget.name,
})
```

### 3.4 场景 ④：申请【文件夹】写入权限

```ts
const result = await FileApi.requestPermission({
  action: FileApi.PERMISSION_WRITE,
  scope: FileApi.SCOPE_DIRECTORY,
  path: 'C:/Users/Admin/Desktop/我的导出',
  widgetId: WidgetApi.widgetId,
  widgetName: WidgetApi.widget.name,
})
```

> 💡 **目录级授权 = 递归覆盖所有后代**：
> 授予 `C:/A/B` 读权限后，`C:/A/B/x.txt`、`C:/A/B/sub/y.json`、`C:/A/B/sub2/deep/z.log` **全部**自动通过。

## 4. 对话框 UI 与三个按钮的语义

主进程会以 Modal 形式弹出 `FilePermissionDialog`（路由 `/dialog/file-permission`，对应 `widgets/src/pages/dialog/file-permission-dialog-page.tsx`），展示的信息有：

- 组件名称（`widgetName`）
- 申请的动作图标（读取 = 📂，写入 = 🛡️）
- 权限类型 Chip：「文件读取」/「文件写入」/「文件夹读取」/「文件夹写入」
- 目标路径（可一键全选复制）

三个按钮（从左到右，语义递增）：

| 按钮 | 对应 RESULT | 行为 |
|---|---|---|
| 拒绝 | `RESULT_DENY` | 不存任何授权；下次同一路径再调仍会弹窗 |
| 允许一次 | `RESULT_ALLOW_ONCE` | 只在本次进程内允许**下一次**对应操作；下次启动失效，**不写 SQLite** |
| 同意（默认，回车） | `RESULT_ALLOW` | 永久同意；写入 `file_permission` 表（SQLite），Widget.js 重启后仍生效 |

交互键盘快捷键：

- `Enter` → 同意（最常用）
- `Esc` → 拒绝

## 5. 推荐调用模式：捕获 PERMISSION_DENIED 自动申请

不要每次读文件前都机械地先弹窗 —— 优先尝试读，被拒绝再申请：

```ts
import { FileApi, WidgetApi } from '@widget-js/core'

async function safeReadFile(filePath: string): Promise<string | null> {
  const widget = WidgetApi.widget

  const tryRead = async () => {
    try {
      return await FileApi.readFile(filePath, 'utf-8')
    }
    catch (e: any) {
      if (e?.code === 'PERMISSION_DENIED') {
        return '__need_permission__' as const
      }
      throw e
    }
  }

  const content = await tryRead()
  if (content !== '__need_permission__') {
    return content
  }

  const result = await FileApi.requestPermission({
    action: FileApi.PERMISSION_READ,
    scope: FileApi.SCOPE_FILE,
    path: filePath,
    widgetId: WidgetApi.widgetId,
    widgetName: widget.name,
  })

  if (result === FileApi.RESULT_DENY) {
    console.warn('用户拒绝了读取权限')
    return null
  }

  return tryRead()
}
```

对写入、目录也同样套用此模式。

## 6. 一次申请，多处复用（父级目录授权覆盖子路径）

若组件需要访问某个目录下的大量文件，**不要逐文件申请**，只需：

```ts
await FileApi.requestPermission({
  action: FileApi.PERMISSION_WRITE,
  scope: FileApi.SCOPE_DIRECTORY,
  path: 'C:/Users/Admin/Desktop/我的导出',
  widgetId: WidgetApi.widgetId,
  widgetName: WidgetApi.widget.name,
})
// 之后对 C:/Users/Admin/Desktop/我的导出/任意层级/任意文件 读写均可直接调用
```

⚠️ **符号链接（symlink / junction）逃逸防护**：
底层 `PermissionManager` 在 grant 和 check 时都会对路径调用 `fs.realpath` 展开 junction/symlink 再比较前缀，避免通过「Desktop 下一个 junction 指向 C:\Windows」这种方式越权。若路径不存在（无法 realpath），会退化为规范化字符串比较。

## 7. 授权的持久化与作用域

| 维度 | ALLOW（同意） | ALLOW_ONCE（允许一次） | DENY（拒绝） |
|---|---|---|---|
| 保存位置 | SQLite `file_permission` 表 | 仅内存 Map `onceAllowed` | 不保存 |
| 跨重启生效 | ✅ 是 | ❌ 否（下次启动失效） | — |
| 跨组件实例（同 widgetName） | ✅ 是 | ✅ 是（同进程） | — |
| 是否只能用一次 | ❌ 不限次数 | ✅ 用完即删（下次再触发需再申请） | — |

撤销单条授权（需要做管理 UI 时使用，主进程侧 API）：

```ts
// main process 内部，PermissionManager.revoke
await permissionManager.revoke(
  'com.example.photo-viewer',     // widgetName
  FileApi.PERMISSION_WRITE,
  FileApi.SCOPE_DIRECTORY,
  'C:/Users/Admin/Desktop/我的导出',
)
```

## 8. 与 widgetName / widgetId 的关系

- **授权匹配 key 使用 `widgetName`**（而不是 `widgetId`）。
- 含义：用户装了组件 A（name 是 `com.example.photo-viewer`），第一次启动实例 A1 申请「桌面读取」并点了「同意」，之后再开任何数量的 A2、A3 实例，直接读桌面都不需要再弹对话框。
- 但不同组件（`com.other.xxx`）还是得各自申请。

因此 **`requestPermission` 的 `widgetName` 必填**，否则会落到 `__anonymous__` 桶，和别的没传 name 的组件共享授权（这通常不安全）。

## 9. 常见 FAQ

**Q1：在用户拒绝后，如何立刻再次弹窗？**
A：`RESULT_DENY` 不会写入任何黑名单，直接再调 `requestPermission(...)` 就会再弹。但 UI 上建议做 toast 先告诉用户「需要权限才能导出」，让用户主动点「重新申请」，避免连续轰炸弹窗。

**Q2：一次申请同时包含读和写？**
A：需要调用两次。每次 requestPermission 只处理一种 `action`。可以 `Promise.all([readReq, writeReq])` 连续弹两个对话框，也可以先读后写串联。

**Q3：路径含中文或空格要转义吗？**
A：不需要，按 Node.js 原样传即可；底层 `normalizePath` 会统一反斜杠和尾部斜杠。

**Q4：我只知道文件相对路径，不知道绝对路径怎么办？**
A：必须先拿到绝对路径再申请。常见做法是调系统文件选择器（Electron `dialog.showOpenDialog` / `showSaveDialog`）让用户挑，返回的结果就是绝对路径。

**Q5：授权路径是 `C:/A/`，目标是 `C:/a/x.txt`（大小写不同）可以吗？**
A：可以。`path.resolve` + realpath 在 Windows 下会走 NTFS 大小写不敏感规则，最终 `pathUnderDir` 基于 realpath 比对，不会因此误判。
