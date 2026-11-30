# 13 · React 项目实践 hooks

这些接口将 itime-web 的窗口交互、记录提醒和消息同步实践提炼到 `@widget-js/react`，不依赖业务 store 或数据仓库。使用前检查项目安装的 React 包根入口与类型声明包含对应导出；本页不表示这些接口已经发布到某个 npm 版本。

| 项目中的通用需求 | React 入口 | 调用方负责 |
|---|---|---|
| 待办、生日、倒计时、番茄钟的重复变更广播 | `useCrossWindowChannel` | 消息 schema、数据重新加载、日期字段恢复 |
| 按记录安排提醒并处理确认/取消 | `useReminderScheduler` | 记录持久化、已完成/删除/过期记录的业务筛选 |
| 拖动后的贴边与延迟隐藏 | `useEdgeWindow` | 是否启用、编辑期间是否允许隐藏 |
| 番茄钟窗口的固定尺寸校正 | `useWindowSizeGuard` | 目标尺寸与启用时机 |
| 日期事件和页面重新激活后的日期刷新 | `useSystemDate` | 日期展示与业务日期计算 |

## 同源跨窗口消息

```ts
// useCrossWindowChannel<T>(name: string, onMessage: (payload: JsonSerialized<T>) => void)
// => { postMessage: (payload: T) => void, error: unknown }
```

同源且共享浏览器存储分区的窗口可按相同 name 收发消息。内部同时尝试原生 `BroadcastChannel` 和 `localStorage`，按消息 ID 保留最近 100 条去重记录；发送方自己的 hook 不接收回声，同一页面的其他 hook 可通过原生频道接收。仅有 storage 时，同一页面内不会额外派发消息。

`postMessage` 在至少一个传输接受消息后返回；它不等待其他窗口处理。两个传输都失败时抛 `AggregateError` 并写入 `error`；下次成功发送清除错误。序列化失败同样抛错并记录，发送前/未挂载或卸载后的调用会明确失败。挂载不会重放 localStorage 中的旧消息。

两条通道使用相同的 JSON 数据：postMessage 接收 T，callback 接收 `JsonSerialized<T>`，将 Date 映射为 string，并递归映射数组、对象和 toJSON 返回值；不负责恢复日期或校验业务字段。undefined（包括对象属性和数组项）、BigInt、函数、Symbol、无效 Date、非有限数值、循环引用，以及 Map/Set/RegExp、类型化数组等非 JSON 容器会抛错，符号键也不接受。发送不会向原 payload 添加 nonce 或修改其字段。消息只负责通知，数据同步与业务 schema 校验放在调用方。

callback 可内联，使用最新已提交的版本；更新 callback 不重建频道。name 改变或卸载时清理频道与 storage 监听，保留的旧发送函数不会改发到新名称的频道。这与宿主 `BroadcastApi` / `useAppBroadcast` 是两套通信入口。

```tsx
import { useCrossWindowChannel } from '@widget-js/react'
import { useState } from 'react'

type RecordChanged = { type: 'changed', recordId: string, updatedAt: string }

export function ChangeNotifier({ recordId }: { recordId: string }) {
  const [received, setReceived] = useState('尚未收到其他窗口的变更')
  const { postMessage, error } = useCrossWindowChannel<RecordChanged>('example.records', (event) => {
    if (event?.type === 'changed' && typeof event.recordId === 'string') {
      setReceived(`记录 ${event.recordId} 已改变`)
      // 在这里重新加载业务数据。
    }
  })

  function notify() {
    try {
      postMessage({ type: 'changed', recordId, updatedAt: new Date().toISOString() })
    }
    catch (error) {
      console.error(error)
    }
  }

  return (
    <section>
      <button type="button" onClick={notify}>通知其他窗口</button>
      <p>{received}</p>
      {error != null && <p role="alert">{error instanceof Error ? error.message : String(error)}</p>}
    </section>
  )
}
```

实际保存流程先完成本地数据写入和当前界面的更新，再调用 postMessage 通知其他窗口；发送方不依赖自己的广播回声刷新。

## 按记录安排提醒

`useReminderScheduler({ onError? })` 返回：

| 成员 | 行为 |
|---|---|
| `schedule(id, at, request)` | id 为非空字符串，at 为 Date 或毫秒时间戳；同 id 的新安排替换旧定时器和旧操作监听 |
| `show(id, request): Promise<void>` | 立即发送，等待操作事件注册完成后才调用宿主通知 API；手动调用捕获拒绝 |
| `cancel(id)` | 清理指定记录的定时器和操作监听 |
| `clear()` | 清理当前 hook 的所有记录 |
| `activeIds` | 已安排的记录，以及仍接受操作的已显示提醒 |
| `error` | 发送或操作回调产生的异常；自动发送失败也通过 onError 反馈 |

`ReminderRequest` 包含 core `ReminderNotificationOption` 的消息、标题、按钮文案、duration 等字段，使用 `onConfirm` / `onCancel` 代替 `confirmBroadcast` / `cancelBroadcast`；回调可返回 Promise。每次提醒使用独立事件名，并绑定当次记录，确认或取消只执行一次；替换同 id 后旧按钮不能触发新记录的动作。

schedule 的过去时间会尽快触发，长时间间隔分段等待以避免定时器溢出；参数无效时同步抛错。业务需要跳过过期记录时，在调用前过滤。运行期间最长每 60 秒复核系统时间，窗口 focus 或页面恢复可见时也重新核对 deadline，以适应系统时钟调整。duration 默认 5000ms；正值在通知发送完成后到期释放操作监听，非正值持续到用户操作或 cancel/clear。到期不调用 onCancel。

提醒属于 hook 活跃 effects 的生命周期：组件卸载或 React Activity 隐藏时会清理全部安排和操作监听。需要跨 Activity 持续提醒时，把 hook 放在持续挂载的 owner，或恢复后按业务记录重建安排。页面关闭、浏览器冻结或宿主退出期间不保证触发；它不保存到系统后台闹钟，也不提供操作系统级的实时调度保证。cancel/clear 不调用宿主全局 `NotificationApi.hide()`，因此不会替其他通知关窗。读取持久记录并重新安排的流程由业务实现。

```tsx
import type { ReminderRequest } from '@widget-js/react'
import { useReminderScheduler } from '@widget-js/react'
import { useState } from 'react'

export function BreakReminder() {
  const [status, setStatus] = useState('尚未安排')
  const { schedule, show, cancel, activeIds, error } = useReminderScheduler()
  const request: ReminderRequest = {
    title: '休息提醒',
    message: '站起来活动一下',
    duration: 30_000,
    confirmButtonText: '完成',
    cancelButtonText: '忽略',
    onConfirm: () => setStatus('已确认'),
    onCancel: () => setStatus('已忽略'),
  }

  return (
    <section>
      <button type="button" onClick={() => schedule('break', Date.now() + 60_000, request)}>一分钟后提醒</button>
      <button type="button" onClick={() => void show('break', request).catch(console.error)}>立即提醒</button>
      <button type="button" onClick={() => cancel('break')}>撤销安排</button>
      <p>{activeIds.includes('break') ? '提醒已安排或等待操作' : status}</p>
      {error != null && <p role="alert">{error instanceof Error ? error.message : String(error)}</p>}
    </section>
  )
}
```

## 四边贴边与自动隐藏

需要从窗口声明开始搭建悬浮组件，或理解多屏坐标、动画取消、托盘显隐与 Vue 迁移时，先读 [悬浮窗贴边实现](14-edge-floating-window.md)。本节保留 hook 的参数与返回值约定。

`useEdgeWindow(options?)` 面向宿主桌面窗口，挂载时不立即移动窗口。一个窗口使用一个贴边控制器；已有 `useAutoHideOnEdge` 的页面按需要迁移，不同时启用两套位置控制。

| 选项 | 默认值与含义 |
|---|---|
| `initialEdge` | `'bottom'`，首次初始化的边；可选 top / bottom / left / right |
| `peekSize` | `6`，隐藏时保留的可见宽度或高度，正安全整数 |
| `hideDelay` | `2000` 毫秒，指针离开后的等待时间 |
| `duration` | `240` 毫秒，移动动画时长；0 直接移动 |
| `enabled` | `true`，关闭后停止新的移动和隐藏调度 |
| `canAutoHide` | 隐藏前检查的函数；返回 false 时跳过隐藏，例如正在编辑时 |
| `onError` | 自动操作失败时的错误反馈 |

返回 `edge/isShown/error` 和 `show/hide/stickToEdge/resetPosition/scheduleHide/cancelHide/onMoved`。前四个移动方法及 onMoved 返回 Promise，手动调用捕获拒绝；scheduleHide/cancelHide 管理延迟隐藏。

hook 自动监听窗口移动、页面 mouseenter/mouseleave；在当前显示器 workArea 内确定最近的边，拖动期间跳过程序移动。`stickToEdge(edge)` 显示并移动到指定边；`resetPosition()` 无动画移到当前显示器底部中央。显示操作会将窗口置顶。取消、禁用或卸载停止后续调度，已经发出的 IPC 不能撤回，窗口也不会自动恢复成挂载前的位置或置顶状态。

```tsx
import { ElectronUtils } from '@widget-js/core'
import { useEdgeWindow } from '@widget-js/react'
import { useState } from 'react'

export function EdgePanel() {
  const [editing, setEditing] = useState(false)
  const connected = typeof window !== 'undefined' && ElectronUtils.hasElectronApi()
  const { edge, isShown, error, stickToEdge, resetPosition } = useEdgeWindow({
    enabled: connected,
    initialEdge: 'right',
    canAutoHide: () => !editing,
  })

  return (
    <section>
      <label><input type="checkbox" checked={editing} onChange={event => setEditing(event.target.checked)} />编辑中保持显示</label>
      <button type="button" disabled={!connected} onClick={() => void stickToEdge('right').catch(console.error)}>贴右侧</button>
      <button type="button" disabled={!connected} onClick={() => void resetPosition().catch(console.error)}>回到底部中央</button>
      <p>{edge} · {isShown ? '显示' : '隐藏'}</p>
      {error != null && <p role="alert">{error instanceof Error ? error.message : String(error)}</p>}
    </section>
  )
}
```

## 固定窗口尺寸与日期

`useWindowSizeGuard({ width, height, interval?, stableSamples?, enabled?, onError? })` 返回 `{ error }`。width/height 为宿主窗口尺寸，使用正安全整数；它们不是 Widget 定义中的网格数量。默认每 300ms 检查一次，连续 3 次位置一致后才把实际尺寸与最大/最小尺寸设为目标值，避免移动时反复校正。检查串行执行；禁用或卸载停止后续检查，已设置的尺寸限制保持不变。`stableSamples` 是正安全整数；interval 为正有限毫秒数且不超过 2147483647。

`useSystemDate(): Date` 首次返回当前日期，之后随宿主日期变化事件、窗口 focus 和页面恢复可见刷新。它不轮询，也不作为每秒计时器；普通网页中仅靠页面重新激活补齐日期。

```tsx
import { ElectronUtils } from '@widget-js/core'
import { useSystemDate, useWindowSizeGuard } from '@widget-js/react'

export function FixedDatePanel() {
  const date = useSystemDate()
  const connected = typeof window !== 'undefined' && ElectronUtils.hasElectronApi()
  const { error } = useWindowSizeGuard({ width: 320, height: 180, enabled: connected })

  return (
    <section>
      <time dateTime={date.toISOString()}>{date.toLocaleDateString()}</time>
      {error != null && <p role="alert">{error instanceof Error ? error.message : String(error)}</p>}
    </section>
  )
}
```

这些 hooks 的公共类型（`UseCrossWindowChannelReturn`、`JsonSerialized`、`ReminderRequest`、`UseReminderSchedulerOptions/Return`、`UseEdgeWindowOptions/Return`、`EdgeWindowEdge`、`UseWindowSizeGuardOptions/Return`）均从 `@widget-js/react` 根入口导入。基础宿主事件监听见 [React API](08-react-api-reference.md)，文件和异步加载见 [开发工具](12-developer-utils.md)。
