# 05 · 文件权限请求

使用 `FileApi` 读取或修改本地文件时，按本页选择权限、申请并处理拒绝。桌面壁纸、桌面目录和图标操作见 [DesktopApi](./10-desktop-api.md)；查看授权、撤销授权及统一存储细节见 [权限管理](./11-permission-management.md)。

React 页面优先使用 `useFilePermission()` 管理申请状态、结果和异常，按钮示例见 [React 权限申请 hooks](08-react-api-reference.md#权限申请-hooks)。权限范围与一次性授权规则仍按本页处理。

## 调用流程

1. 确定目标的绝对路径、`action`（读取或写入）和 `scope`（文件或目录）。Windows 使用 `C:/...` 或完整 UNC 路径；`C:photo.png`、`\photo.png` 不是完整绝对路径。
2. 已有授权时直接执行操作。需要申请时，`await FileApi.requestPermission({ action, scope, path })`，收到 `RESULT_DENY` 后结束当前操作，等待用户主动重试。
3. 收到 `RESULT_ALLOW` 或 `RESULT_ALLOW_ONCE` 后执行所需操作。写入和读取是独立权限；目录写权限不包含目录读权限。
4. 处理授权撤销或一次性权限已消费的情况：宿主检查失败会抛出 `PERMISSION_DENIED`。IPC 传递的错误也可能只保留包含 `Permission denied` 的消息；确认是权限错误后再申请，获准后重试一次。其他错误正常上抛，避免循环弹窗。

`FileApi` 是单例，直接从 `@widget-js/core` 导入。方法依赖 Widget.js 宿主，普通网页不能假定文件 API 可用。

## 请求与调用者身份

```ts
interface FilePermissionRequest {
  action: 'read' | 'write'
  scope: 'file' | 'directory'
  path: string
  widgetId?: string
  widgetName?: string
}
```

调用者身份由主进程根据实际 IPC sender 和所属宿主窗口确定，只接受主 frame。已注册组件使用宿主绑定的 `filePermissionIdentity`，通常是组件名；没有绑定身份的窗口获得独立的 `session:<uuid>` 身份。

`widgetName`、`widgetId` 虽仍存在于请求类型中，但不能指定或伪造授权归属。示例省略这两个字段；也不需要从组件实例读取它们来申请权限。相同可信组件身份的实例共享授权，不同身份隔离。

## 方法所需权限

下表描述当前 `WidgetFileChannelHandler` 的检查。目录授权覆盖同一动作下、解析真实路径后仍位于目录内的后代。

| 操作 | 所需权限 |
|---|---|
| `readFile`、`getFileInfo`、`getMimeType`、`getPictureMetadata`、`extractIcon`、`readShortcutLink` | 目标文件的 `read`；可由父目录的读取授权覆盖 |
| `readDirectory` | 目标目录的 `read` |
| `isDirectory`、`exists` | 目标路径的 `read`，宿主推断文件或目录范围 |
| `delete`、`trashItem` | 目标路径的 `write` |
| `downloadUrl({ savePath, fileName, ... })` | 拼接后的目标文件 `savePath/fileName` 的 `write` |
| `move(from, to)` | 源路径的 `read` 和 `write`，以及目标路径的 `write` |
| `openPath`、`showItemInFolder`、`getDocumentFolder` | 当前方法不执行上述文件权限检查；返回路径不代表后续读写已获授权 |

目录授权决定可访问范围；`readDirectory` 的 `deep` 控制本次列目录深度，默认 `1`、最大 `3`。返回值是目录的 `SystemFile`，条目位于 `children`，不是文件内容。

## 申请并读取文件或目录

以下函数接收业务已确定的绝对路径。只在结果明确为 `allow` 或 `allow-once` 时读取；拒绝或未取得有效决定时返回 `undefined`。文本示例使用新增 `FileUtils`，先核对已安装 core 的根入口导出，版本与编码说明见 [文件与异步加载工具](12-developer-utils.md)。

```ts
import type { SystemFile } from '@widget-js/core'
import { FileApi, FileUtils } from '@widget-js/core'

export async function requestReadFile(absolutePath: string): Promise<string | undefined> {
  const result = await FileApi.requestPermission({
    action: FileApi.PERMISSION_READ,
    scope: FileApi.SCOPE_FILE,
    path: absolutePath,
  })
  if (result === FileApi.RESULT_ALLOW || result === FileApi.RESULT_ALLOW_ONCE) {
    return FileUtils.readText(absolutePath)
  }
  return undefined
}

export async function requestReadDirectory(absolutePath: string): Promise<SystemFile | undefined> {
  const result = await FileApi.requestPermission({
    action: FileApi.PERMISSION_READ,
    scope: FileApi.SCOPE_DIRECTORY,
    path: absolutePath,
  })
  if (result === FileApi.RESULT_ALLOW || result === FileApi.RESULT_ALLOW_ONCE) {
    return FileApi.readDirectory(absolutePath, { deep: 1 })
  }
  return undefined
}
```

`FileApi.readFile(filePath: string): Promise<string>` 仍返回 **base64**，没有 encoding 参数。文本直接用 `FileUtils.readText(path)`，JSON 用 `FileUtils.readJson<unknown>(path)`；默认严格按 UTF-8 解码，编码错误会 reject。这些工具每次只调用一次 `readFile`，不会先用 `exists` 消耗单次授权，也不会自动申请权限。

### 让用户选择路径

当前宿主在 `DialogApi.pickFile(extensions?)` 或 `DialogApi.pickFolder()` 成功后，已为实际调用者授予所选文件或目录的读取权限。取消返回 `undefined`。因此成功选择后可以直接读取，无需再弹一次读取申请；写入仍需另行申请 `PERMISSION_WRITE`。

```ts
import { FileUtils } from '@widget-js/core'

export async function readPickedTextFile(): Promise<string | undefined> {
  const picked = await FileUtils.pickText(['txt'])
  return picked?.content
}
```

## 对话框结果与有效期

权限申请通过宿主 `FilePermissionDialog` 打开前端 `/dialog/file-permission` 页面，显示动作、文件或目录范围、目标路径和宿主确定的来源。实现页面为 `packages/widgets/src/pages/dialog/file-permission-dialog-page.tsx`，组件调用方只需等待 `requestPermission` 的结果。

| 按钮 | 常量 / 返回值 | 行为 |
|---|---|---|
| 拒绝 | `RESULT_DENY` / `'deny'` | 不增加授权；未选择就关闭窗口也按拒绝处理 |
| 允许一次 | `RESULT_ALLOW_ONCE` / `'allow-once'` | 仅内存保存，下一次匹配的权限检查消费后删除 |
| 同意 | `RESULT_ALLOW` / `'allow'` | 可信持久身份写入统一 `permission` 表；保存完成后结束 loading 并关闭弹窗 |

一次性授权不写数据库，宿主重启后失效，并发请求也只能有一次消费成功。一次性授权在权限检查通过时消费，后续文件操作失败也不会自动补回。`move` 等复合操作含多次检查，单个目录的一次写入授权不能覆盖整套检查。

`session:<uuid>` 和 `__anonymous__` 身份的“同意”仅在当前宿主进程内有效，不写入持久表。旧 `file_permission` 表只作为迁移来源；新文件授权使用统一表中的 `kind: 'file'`、`identity`、`action`、`scope`、`resource`。授权列表与撤销流程统一见 [权限管理](./11-permission-management.md)。

## 路径与符号链接边界

- 授权检查比较解析后的真实路径。目录下的 junction/symlink 指向目录外时，该外部目标不被目录授权覆盖。
- 对尚未创建的文件，宿主向上寻找现存祖先并解析真实路径，再补回未创建的子路径；新文件也必须位于授权目录内。
- 悬空符号链接或真实路径解析失败时不能通过检查，不会退化成简单字符串前缀放行。
- 已记录真实目标的链接若改变指向，需要重新授权。Windows 盘符根目录保留末尾斜杠（如 `C:/`），完整 UNC 路径同样按根目录边界处理。
