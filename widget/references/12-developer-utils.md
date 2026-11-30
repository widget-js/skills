# 12 · 文件与异步加载工具

读取文本或 JSON、导入文件、管理按钮异步状态或定时刷新数据时阅读。本页对应当前源码新增的 `FileUtils`、`useAsyncTask`、`usePolling`，不代表已发布到某个 npm 版本；使用前核对实际解析到的 core/react 根入口和类型声明包含这些导出。

## 选择入口

| 需求 | 入口 |
|---|---|
| 读取业务已确定的文件路径 | `FileUtils.readText` / `readJson`；调用前确保读取权限 |
| 用户选择后导入文件 | `FileUtils.pickText` / `pickJson`；取消返回 `undefined` |
| 点击按钮加载或执行异步任务 | `useAsyncTask(task)`，由事件调用 `execute(...)` |
| 持续刷新只读数据 | `usePolling(task, options)`，自动串行调度，也支持手动 `refresh()` |

## FileUtils

从 `@widget-js/core` 根入口导入 `FileUtils` 及配套类型：

```ts
interface ReadTextOptions {
  encoding?: string // 默认 'utf-8'，使用 TextDecoder 支持的编码名称
  fatal?: boolean // 默认 true，遇到无效字节时 reject
}

interface PickedFile<T> {
  path: string
  content: T
}

// FileUtils 的公开方法签名：
// readText(path: string, options?: ReadTextOptions): Promise<string>
// readJson<T = unknown>(path: string, options?: ReadTextOptions): Promise<T>
// pickText(extensions?: string[], options?: ReadTextOptions): Promise<PickedFile<string> | undefined>
// pickJson<T = unknown>(options?: ReadTextOptions): Promise<PickedFile<T> | undefined>
```

`readText` 将 `FileApi.readFile` 返回的 base64 解码成文本；`readJson` 再执行 JSON 解析。每次读取只调用一次 `readFile`，不先检查 `exists`，也不自行申请权限。已知路径的权限由调用方处理，参见 [文件权限](05-file-permission.md)。

`pickText` 使用 `DialogApi.pickFile(extensions)`，`pickJson` 固定按 `['json']` 过滤；当前宿主为用户所选路径授予读取权限，工具随后直接读取，不再弹第二次读取申请。选择取消正常返回 `undefined`；宿主不可用、读取失败、编码不支持、严格解码失败或 JSON 语法错误都会 reject，不能当作用户取消。

`fatal: false` 允许解码器用替代字符处理无效字节；默认 `true` 可避免悄悄改变文件内容。`readJson<T>` / `pickJson<T>` 的泛型只影响 TypeScript 返回类型，不校验文件结构。默认使用 `unknown`，需要业务字段时再按实际 schema 验证。

### 示例：导入 JSON 文件

下面的按钮通过 `useAsyncTask` 管理选择、读取、解析的完整加载状态；读取成功后展示路径和内容。取消不报错，返回值为 `undefined`。

```tsx
import { FileUtils } from '@widget-js/core'
import { useAsyncTask } from '@widget-js/react'

export function ImportJsonButton() {
  const { execute, data, error, loading, reset } = useAsyncTask(() => FileUtils.pickJson())

  return (
    <section>
      <button type="button" disabled={loading} onClick={() => void execute().catch(console.error)}>
        {loading ? '正在导入…' : '导入 JSON'}
      </button>
      <button type="button" onClick={reset}>清空结果</button>
      {error != null && <p role="alert">{error instanceof Error ? error.message : String(error)}</p>}
      {data && (
        <>
          <p>{data.path}</p>
          <pre>{JSON.stringify(data.content, null, 2)}</pre>
        </>
      )}
    </section>
  )
}
```

## useAsyncTask

`useAsyncTask(task)` 不会自动调用 task。传入返回 Promise 的函数，`execute(...args)` 使用对应参数执行并返回本次结果；可以直接传内联函数，每次执行使用最新已提交渲染中的回调。

| 返回字段 | 行为 |
|---|---|
| `execute(...args)` | 每次调用独立执行；成功返回 task 的值，失败 reject |
| `data` | 最近一次有效成功结果，初始为 `undefined`；重新加载时保留旧值 |
| `error` | 任务异常，初始为 `undefined`；展示前按 `unknown` 处理 |
| `loading` | 该实例是否还有未结束的任务，包括重叠执行的旧任务 |
| `reset()` | 清空 data/error，并使已发起任务的结果不再写入状态；不取消任务，loading 仍等待任务结束 |

重叠任务各自完成，但只有最后发起的任务更新 `data/error`，避免较慢的旧响应覆盖新结果。`reset()` 和卸载不取消已发出的网络请求或宿主操作，也不改变调用者已经拿到的 Promise；仍需处理 `execute()` 的拒绝。

### 示例：申请权限后读取文本

把申请与读取放在同一个 task 中，`loading` 就覆盖整个过程。只有本次明确允许后才读取；拒绝正常返回 `undefined`。每次点击重新向宿主确认权限，不复用上次决定。

```tsx
import { FileUtils } from '@widget-js/core'
import { useAsyncTask, useFilePermission } from '@widget-js/react'

export function ReadTextPanel({ absolutePath }: { absolutePath: string }) {
  const { requestPermission } = useFilePermission()
  const { execute, data, error, loading } = useAsyncTask(async (path: string) => {
    const decision = await requestPermission({ action: 'read', scope: 'file', path })
    if (decision === 'allow' || decision === 'allow-once') {
      return FileUtils.readText(path)
    }
    return undefined
  })

  return (
    <section>
      <button type="button" disabled={loading} onClick={() => void execute(absolutePath).catch(console.error)}>
        {loading ? '正在加载…' : '读取文本'}
      </button>
      {error != null && <p role="alert">{error instanceof Error ? error.message : String(error)}</p>}
      <pre>{data ?? '尚未读取文件或本次未获授权'}</pre>
    </section>
  )
}
```

## usePolling

`usePolling(task, options)` 面向可重复读取的数据加载，task 是无参数的 `() => Promise<T>`。权限申请、提交表单和写入文件等有副作用的操作使用事件和 `useAsyncTask`，不放入轮询。

| 选项 | 默认值与行为 |
|---|---|
| `interval` | 必填，正的有限毫秒数，最大 `2147483647`；表示本次完成后到下次开始的等待时间 |
| `immediate` | `true`，启动自动调度时立即执行；`false` 则先等待 interval |
| `enabled` | `true`；`false` 停止自动调度，仍允许手动 refresh |
| `pauseWhenHidden` | `true`，页面隐藏时暂停自动调度，恢复可见时立即刷新 |

返回 `{ data, error, loading, refresh }`。`data/error/loading` 用于展示加载状态；`refresh(): Promise<T>` 手动触发读取。任务尚未完成时，自动和手动刷新会合并到同一个 Promise，避免请求重叠。自动调用失败会更新 `error` 并继续按间隔重试；手动 `refresh()` 的拒绝由调用方捕获。

新一轮调度使用最新已提交的 task，不会因内联函数每次渲染产生新引用而重启。上述选项的值变化会重新调度：允许自动执行时按 immediate 决定立即刷新或先等待 interval。暂停、隐藏和卸载不取消已发送的操作；当前任务完成后才可能开始下一次。

### 示例：定时读取鼠标位置

`DeviceApi.getCursorScreenPoint()` 的实际返回类型是 `Promise<Point>`，Point 包含数值 `x/y`。示例只在连接 Widget.js 宿主时启用自动调度，并在手动刷新时捕获错误。

```tsx
import { DeviceApi, ElectronUtils } from '@widget-js/core'
import { usePolling } from '@widget-js/react'

export function CursorPosition() {
  const connected = typeof window !== 'undefined' && ElectronUtils.hasElectronApi()
  const { data, error, loading, refresh } = usePolling(
    () => DeviceApi.getCursorScreenPoint(),
    { interval: 1000, enabled: connected },
  )

  return (
    <section>
      <p>{connected ? '鼠标位置' : '请在 Widget.js 宿主内运行'}</p>
      <p>{data ? `X: ${data.x}, Y: ${data.y}` : '暂无数据'}</p>
      <button type="button" disabled={!connected || loading} onClick={() => void refresh().catch(console.error)}>
        {loading ? '刷新中…' : '立即刷新'}
      </button>
      {error != null && <p role="alert">{error instanceof Error ? error.message : String(error)}</p>}
    </section>
  )
}
```

如果加载器改为 `HttpApi.get(url)`，其返回值是字符串，需要 JSON 时在 task 内解析并校验结构；不要把它当作已解析的泛型对象。宿主 API 的其他边界见 [core API](06-core-api-reference.md)。
