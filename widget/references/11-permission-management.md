# 11 · 权限管理与持久化

在开发宿主的权限管理设置页、解释授权生命周期或排查授权存储时阅读。普通组件申请文件访问使用 `FileApi.requestPermission()`，申请设置壁纸使用 `DesktopApi.requestPermission()`；它们的开发示例分别见 [文件权限](05-file-permission.md) 和 [DesktopApi](10-desktop-api.md)。

普通 React 组件使用 [useFilePermission / useDesktopPermission](08-react-api-reference.md#权限申请-hooks) 管理申请交互。hook 的 `result` 只是上次申请决定，不通过本页的 `PermissionApi` 查询或维护组件授权状态。

## PermissionApi 的调用边界

`PermissionApi` 仅供宿主应用的 `/setting/permissions` 页面列举和撤销权限。宿主同时核对：调用来自主 frame、WebContents 是宿主注册的应用窗口、实际文档 URL 与权限设置页一致。普通组件、任意浏览器页面或仅伪造同名路径的页面不能调用它。

接口只有两个：

```ts
import type { PermissionGrant } from '@widget-js/core'
import { PermissionApi } from '@widget-js/core'

// 仅在宿主权限管理页面执行。
const grants = await PermissionApi.getPermissions()
for (const grant of grants) {
  console.log(grant.displayName || grant.identity, grant.kind, grant.lifetime)
}

export async function revoke(grant: PermissionGrant) {
  await PermissionApi.revokePermission(grant.id)
  return PermissionApi.getPermissions()
}
```

撤销调用完成后再显示成功并刷新列表；失败时反馈错误，不能将本地删行视为撤销成功。`id` 是宿主提供的 opaque 标识，直接原样传回；它不等同于数据库行号，前端不解析或拼接它。

`PermissionGrant` 是下面两种记录的联合类型：

| 字段 | 所有记录 | 文件记录 | 桌面记录 |
|---|---|---|---|
| `id` | string，供撤销使用 | | |
| `identity` | 宿主确定的授权归属 | | |
| `displayName` | 可选展示名称 | | |
| `lifetime` | `persistent` / `session` / `once` | | |
| `kind` | | `'file'` | `'desktop'` |
| `action` | | `'read'` / `'write'` | `'set-wallpaper'` / `'set-wallpaper-widget'` |
| `scope` | | `'file'` / `'directory'` | 无此字段 |
| `path` | | 被授权的绝对路径 | 无此字段 |

按 `identity` 分组，标题用 `displayName || identity`。宿主按已安装组件名称查询本地化 title；组件已卸载或无法解析时可以没有 displayName。展示名称不能改变授权归属，同名标题也不能合并权限。

## 身份与生命周期

文件和桌面授权都依据真实 IPC 发送窗口解析身份。宿主登记的组件窗口使用 `filePermissionIdentity`，通常为组件名；同一身份下的多个实例共享对应授权。前端传入的组件名称或展示文本不决定授权身份。无法匹配已登记窗口时，宿主为该 WebContents 分配 `session:<随机值>`，避免不相关窗口共享授权。

| 生命周期 | 保存位置与有效范围 |
|---|---|
| `persistent` | 用户选择“允许”且身份稳定，写入 SQLite，跨宿主重启保留，直到撤销 |
| `session` | 未注册窗口选择“允许”，仅内存中对该发送窗口身份生效；重启失效 |
| `once` | 用户选择“允许一次”，仅内存中保留待消耗授权，下一次匹配检查消耗；重启失效 |

`deny` 不新增授权记录。单次是一次受保护操作的权限检查，不是一整个业务流程，也不保证失败时返还。桌面两个 action 独立；文件按 identity、action、scope、path 授权，目录权限按实际路径覆盖其内部目标。读取桌面条目和图标显隐当前不需要申请，不会因此生成授权记录。

列表包括持久、会话和仍未消耗的单次授权。同一能力的不同生命周期会合并展示；撤销会清除此 identity / 能力 / 路径组合的所有对应内存授权和持久记录。宿主用修订号及按授权键串行的存储操作，阻止正在进行的查询或保存把已撤销授权重新写回缓存。撤销不负责停止已经完成权限检查的操作，也不自动关闭已运行的壁纸。

## 授权对话框由宿主发起

`requestPermission()` 触发宿主创建文件或桌面权限对话框，用户选择后由主进程处理并保存。桌面对话框严格校验结果发送者是对应对话框的主 frame。普通组件只调用公开申请接口，不自行打开对话框路由、发送结果 IPC 或写配置来代替申请；`PermissionApi` 没有 grant 方法。

为宿主修改对话框时，保持申请身份由主进程解析，并严格验证结果来自对应对话框的真实 WebContents 和主 frame，不能仅依赖窗口 ID 或页面传入的身份字段；保留关闭/取消和保存完成后的反馈。桌面请求期间申请窗口导航或关闭会取消请求，避免新页面继承待处理的授权结果。

## 统一 permission 表

持久文件授权和桌面授权统一由 `PermissionRepository` 存入 SQLite 的 `permission` 表。会话、单次、拒绝记录不写入此表。

| 列 | 含义 |
|---|---|
| `id` | 自增主键，仅宿主存储内部使用 |
| `identity` | 稳定调用者身份 |
| `kind` | `file` 或 `desktop` |
| `action` | 对应 kind 的能力名称 |
| `scope` | 文件为 `file` / `directory`；桌面为 `global` |
| `resource` | 文件为规范化绝对路径；桌面为空字符串 |
| `createdAt` | 创建时间戳，毫秒 |

唯一索引 `IDX_permission_grant` 覆盖 `(identity, kind, action, scope, resource)`。仓库校验 kind/action/scope/resource 组合，排除空身份、`__anonymous__` 和 `session:` 身份。文件路径规范化保留盘符或共享根，不通过路径规范化扩大授权范围。

启动时先同步表结构，再在一个事务中迁移：

- 旧 `file_permission` 的有效记录映射到 `kind: 'file'`，保留有效的 createdAt；旧盘符根 `C:` 恢复成 `C:/`。
- 旧 `key_value` 中 `desktop.permission.v1:` 前缀、值为 `allow` 的有效记录映射到 `kind: 'desktop'`。
- 插入时按唯一索引去重，然后删除已迁移的对应旧记录；无效源记录保留。事务失败整体回滚并停止启动，迁移成功后才注册 IPC、加载权限。

因此重复启动可重跑迁移，已迁移后撤销的授权不会再由遗留源记录恢复。旧 desktop key 是迁移输入，不是当前写入位置；通用配置 API 仍保护该保留前缀。运行时通过权限管理 API 撤销，直接删数据库行不能同步清除进程缓存。

## 数据库路径与用户边界

数据库文件按当前操作系统用户的目录决定：

1. 系统 Documents 目录存在时：`<documents>/Widget/db/widgets.db`。
2. Documents 不可用时：`<home>/widget/Widget/db/widgets.db`。

Documents 可能被系统重定向到 OneDrive 或其他位置，不能硬编码 `C:/Users/某用户名/Documents`，也不能假定数据库位于 Electron `userData`。此规则按操作系统用户目录隔离；切换 Widget.js 应用登录账号并不会自动切换数据库。不同操作系统用户通常使用各自目录；若主动共享或复制同一个数据库文件，授权记录也随之共享或复制。

这些路径用于解释和排查；组件通过公开 API 申请权限，宿主管理页通过 PermissionApi 撤销，不把直接修改用户数据库当作接入步骤。

有源码时核对：core 的 `src/api/PermissionApi.ts`、`src/api/interface/IPermissionApi.ts`；Electron 的 `src/ipc/PermissionManagementAccess.ts`、`src/ipc/FilePermissionIdentity.ts`、`src/ipc/channel/PermissionChannelHandler.ts`、`src/manager/PermissionManager.ts`、`src/manager/DesktopPermissionManager.ts`、`src/database/entity/Permission.ts`、`src/database/repository/PermissionRepository.ts`、`src/database/migration/migrateLegacyPermissions.ts`、`src/config.ts` 与 `src/util/FileUtils.ts`。这些是源码位置提示，不是安装本技能所需的文件依赖。
