# `@widget-js/react` API Reference

本手册基于 `@widget-js/react` 26.8.10 的公开根入口。它是 Widget.js 的 React 19 UI 与宿主 hooks 层，peer dependencies 为 React/React DOM `^19.2.0` 和 `@widget-js/core >=26`。

## 导入与运行边界

```tsx
import { WidgetWrapper, useWidget } from '@widget-js/react'
```

- 只从 `@widget-js/react` 根入口导入公开成员，不依赖 `src/`、`dist/` 或 `components/ui/*` 深路径。
- 包根入口会导入基础 `index.css`，包也提供 `@widget-js/react/style.css` 子路径。若消费端构建未自动保留包 side-effect CSS，再显式导入该样式。
- `WindowControls`、托盘、IPC、贴边隐藏和窗口动画依赖 Widget.js/Electron 宿主；普通网页/SSR 中不可直接假定可用。
- Hooks 必须遵循 React hooks 规则。传给监听类 hook 的 callback 应用 `useCallback` 保持稳定，否则会重复解绑/订阅。
- 优先用高层 `useWidget` 与 wrapper；只有高层 API 不满足需求时才组合底层 hooks。

## 组件

### Widget 容器

```ts
WidgetWrapper(props: {
  shadowColor?: string
  padding?: number
  children?: ReactNode
  background?: ReactNode
})

OverlapWidgetWrapper(props: {
  shadowColor?: string
  padding?: number
  children?: ReactNode
})

WidgetFitBox(props: {
  width?: number
  height?: number
  widgetWidth?: number
  widgetHeight?: number
  children?: ReactNode
})
```

- 普通桌面 widget 用 `WidgetWrapper`：它处理编辑态遮罩、默认 `WidgetBackground` 和 overlap 拖拽按钮。自定义背景通过 `background` 注入。
- overlap 窗口用 `OverlapWidgetWrapper`：它应用 `useOverlapWidgetWrapper` 的纵向位移过渡。
- `WidgetFitBox` 用目标外框 `width/height` 与内容原始尺寸 `widgetWidth/widgetHeight` 计算缩放。
- `WidgetBackground()` 提供默认背景堆叠；`WidgetOverlapDragButton()` 只在 `DeployMode.OVERLAP` 渲染，通常无需手动添加。

### 窗口组件

```ts
Window(props: { title: ReactNode; children: ReactNode; footer?: ReactNode })

WindowTitleBar(props: {
  title: ReactNode
  className?: string
  minimize?: boolean
  maximize?: boolean
  close?: boolean
  floating?: boolean // 默认 false
})

WindowControls(props: {
  minimize?: boolean
  maximize?: boolean
  close?: boolean
  floating?: boolean // 默认 true
})
```

`Window` 适合配置/管理页，固定标题栏和可选 footer，正文独立滚动。标题栏有 `app-region: drag`，控制按钮已设 `no-drag`。单独使用 `WindowControls` 时默认固定右上角；嵌入自定义标题栏时传 `floating={false}`。

### Button

根入口公开 `Button` 和 `buttonVariants`。`Button` 支持当前实现的 variant/size 类型；应让 TypeScript 推导具体联合值，不硬编码文档外的新样式名。

## 配置表单组件

所有组件均为受控组件，值由调用方持有：

```ts
WidgetBindShortcutFieldProps = {
  title?: string; value?: string; placeholder?: string; clearable?: boolean
  onChange?: (value: string) => void
}

WidgetCheckboxFieldProps = {
  title?: string; checked?: boolean; disabled?: boolean
  onCheckedChange?: (checked: boolean) => void
}

WidgetSliderFieldProps = {
  title?: string; value?: number; min?: number; max?: number; step?: number
  disabled?: boolean; onChange?: (value: number) => void
}

WidgetPixelSliderFieldProps = {
  title?: string; value?: number | string; min?: number; max?: number; step?: number
  disabled?: boolean; onChange?: (value: string) => void // 返回如 "16px"
}

WidgetFontSelectorProps = {
  value?: string; disabled?: boolean; placeholder?: string; options?: string[]
  onChange?: (value: string | undefined) => void
}

WidgetProxyFieldProps = {
  protocol?: 'http' | 'https' | 'sock4' | 'sock5'
  host?: string; port?: string; disabled?: boolean; locale?: string
  labelWidth?: string | number
  onProtocolChange?: (value: ProxyProtocol) => void
  onHostChange?: (value: string) => void
  onPortChange?: (value: string) => void
}
```

- `WidgetColorField`：颜色输入/预设色面板；使用其 `value`、`disabled`、`predefine`、`onChange` 等公开 props。
- `WidgetCodeEditor`：Monaco CSS/JavaScript/TypeScript 编辑器；核心 props 为 `value`、`language`、`height`、`readOnly`、`onChange`，体积敏感页面应注意 Monaco 成本。
- `WidgetThemeForm({ themeOption, value, onChange, showSectionHeader?, className? })`：以 `AppTheme` 为值，根据 `WidgetThemeOption` 显示全局主题、颜色、文字和背景设置。

表单入口未公开内部 `WidgetFormField` 和多数 `components/ui` 基础件；包使用方不要使用深路径导入它们。

## 页面级 hooks

### `useWidget(options?)`

首选页面入口 hook：

```ts
interface UseWidgetOptions extends UseWidgetParamsOptions, UseWidgetThemeOptions {
  widgetId?: string
  widgetName?: string
  defaultOverlapMenu?: boolean | UseDefaultOverlapContextMenuOption
  useBroadcastEvent?: string[]
  onBroadcastEvent?: (event: BroadcastEvent) => void
}

interface UseWidgetReturn {
  widgetParams: WidgetParams
  widgetTheme: AppTheme
  dataLoaded: boolean
  setDataLoaded(loaded: boolean): void
  language: string
  sizeStyle: { width: string; height: string }
  size: { width: number; height: number }
  save(options?: { closeWindow?: boolean; sendBroadcast?: boolean }): Promise<void>
}
```

它组合参数、主题、尺寸、数据/语言广播，并在 overlap 模式默认启用上下文菜单。不要再重复调用相同职责的底层 hook。当前 `save` 实现只处理 `closeWindow`，不能假设它会持久化任意业务数据。

### 参数、主题、尺寸与存储

- `useWidgetParams({ debugParams? }) => WidgetParams`：宿主外调试时传完整 `debugParams`，至少准备 `id/name/width/height`。
- `useWidgetTheme(options?) => { widgetTheme, setWidgetTheme, useGlobalTheme }`：默认立即注入主题 CSS；支持 `defaultTheme`、`immediate`、`onThemeChanged`。
- `useWidgetSize() => { windowWidth, windowHeight, width, height, sizeStyle }`：监听 viewport，并把可用宽高计算为窗口尺寸各减去 24px 固定留白；它不是直接读取 `WidgetParams`。
- `useWidgetScale(width, height, widgetWidth, widgetHeight) => number`：适配缩放比。
- `useWidgetStorage<T>(key, initialValue)`：返回 `useLocalStorage` 风格的 `[value, setter]`，实际 key 会追加 widget ID。
- `useWidgetWrapper({ padding?, shadowColor? }) => { wrapperRef }`：写入 wrapper CSS 变量。
- `useOverlapWidgetWrapper() => { widgetYTransition, isWidgetHide }`。
- `useWindowSize() => { width, height }`：浏览器 viewport 尺寸。

### 应用状态

- `useAppLanguage({ onLoad?, onChange? }?) => string`。
- `useAppVersion() => { version, isGreaterOrEqual, isLessThan }`。
- `useUser(onload?)`：当前登录用户状态与会话动作。
- `useWidgetProxyConfig({ storageKey? }?) => { config, setConfig, proxyRule, updateProxy, hasProxyRule }`。协议联合值源码写作 `sock4/sock5`；保持与该包类型一致。

## 宿主事件 hooks

- `useAppBroadcast(events: string[], callback: (event: BroadcastEvent) => void)`。
- `useIpcListener(channel: string, callback: (...args: any[]) => void)`：mount 注册、unmount 移除。
- `useMenuListener(callback)`、`useShortcutListener(callback)`、`useKeyboardEvent(callback)`、`useMouseEvent(callback)`、`useNotification(callback)`：对应宿主 channel 的类型化监听。
- `useWindowOpenHandler(callback: (detail: HandlerDetails) => void)`：处理窗口打开事件。
- `useSupabaseChannel(channelName, callback)`：订阅 Supabase realtime channel。

### 上下文菜单

```ts
useContextMenu({
  menus: WidgetMenuItem[] | Promise<WidgetMenuItem[]>,
  onMenuClick?,
  onMenuCheckChanged?,
}) => { removeMenu(ids), updateMenu(items) }
```

`useDefaultOverlapContextMenu(optionsOrBoolean?)` 提供“置顶”和“贴边隐藏”。可通过 `defaults` 设置 `alwaysOnTop`、`overlapStickEdge`、`overlapStickEdgeHide`，也可追加自定义 `menus`。

### 托盘

```ts
useTray({
  image: string,
  tooltip: string,
  menu?: WidgetMenuItem[],
  onClick?, onRightClick?, onMiddleClick?, onMouseEnter?, onMouseLeave?,
})
```

无 `onClick` 时，左键默认调用 `BrowserWindowApi.show()`。

## 窗口动画与贴边隐藏

`useWindowAnimationX/Y(options)` 返回 `{ animate(target), isPlaying }`。options 支持：

```ts
{
  spring?: SpringOptionsWithoutFromToDuration
  duration?: number
  transition?: ((v: number) => number) | [number, number, number, number]
  onStart?: () => void
  onComplete?: () => void
  onStop?: () => void
}
```

动画内部会用 `useWindowSizeLock` 临时锁定窗口最小/最大尺寸与 resizable 状态。`useWindowSizeLock()` 直接暴露 `{ lock, unlock }`，低层定制动画时才使用。

`useAutoHideOnEdge({ storageKey, transition? })` 支持 `top | left | right | none`，返回 `showWindow`、`hideWindow`、`isShowed`、`isAutoHide`、`setIsAutoHide`、`correctPosition`、`checkHideWindow`、`calcEdge`、`stickToEdge`、`stickEdge`。它依赖真实宿主窗口、屏幕与鼠标热区 API，只用于 overlap 窗口。

## 配置模型与工具

`WidgetConfigOption`：配置页面能力声明，字段为 `custom`、`title`、`showFooter`、`theme`。`WidgetThemeOption` 控制全局主题、圆角、背景色/边框/阴影、字号范围、主色、文字色和字体选择。实例提供 `isSupportBackgroundSetting()` 与 `isSupportTextSetting()`。

`cn(...classValues)` 使用 `clsx + tailwind-merge` 合并 className。

## 推荐组合

普通 widget：

```tsx
import { WidgetWrapper, useWidget } from '@widget-js/react'

export function ClockWidget() {
  const { widgetTheme, sizeStyle } = useWidget()
  return (
    <WidgetWrapper padding={12}>
      <div style={sizeStyle} data-global-theme={widgetTheme.useGlobalTheme}>Clock</div>
    </WidgetWrapper>
  )
}
```

配置页：

```tsx
import { Button, WidgetThemeForm, Window, useWidgetTheme } from '@widget-js/react'

export function ConfigPage() {
  const { widgetTheme, setWidgetTheme } = useWidgetTheme()
  return (
    <Window title="Widget settings" footer={<Button>Save</Button>}>
      <WidgetThemeForm
        themeOption={{ useGlobalTheme: true, color: true, backgroundColor: true }}
        value={widgetTheme}
        onChange={setWidgetTheme}
      />
    </Window>
  )
}
```

需要宿主 API 的完整签名时读取 [06-core-api-reference.md](./06-core-api-reference.md)，需要 `WidgetParams/AppTheme/WidgetMenuItem` 等模型时读取 [07-core-models-utils.md](./07-core-models-utils.md)。

