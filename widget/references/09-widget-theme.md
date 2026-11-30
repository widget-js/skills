# Widget Theme（主题系统）使用手册

覆盖 `@widget-js/core` 的 `AppTheme` 模型、`@widget-js/react` 的 `useWidgetTheme` hook / `WidgetThemeForm` 组件、以及 Electron 宿主侧的全局主题注入流程。Widget 级主题（每个 widget 独立保存）与 App 级全局主题（`AppApi.CONFIG_WIDGET_THEME_CSS` 存储，所有窗口统一注入）都在本手册说明。

---

## 1. 概念速览：两套主题层级

| 层级 | 存储位置 | 注入方式 | 开关 |
|------|---------|---------|------|
| **全局主题 App Theme** | `KeyValueRepository` 中 key=`AppApi.CONFIG_WIDGET_THEME_CSS` | Electron 主进程 `BrowserWindow.webContents.insertCSS`，所有窗口共用 | `AppTheme.useGlobalTheme = true`（widget 侧跟随全局） |
| **组件主题 Widget Theme** | `localStorage["widget-theme/${widgetId}"]` | `AppTheme.injectCSS()` 写入变量；含 `customCSS` 时在根元素所属文档中维护样式表 | `AppTheme.useGlobalTheme = false`（widget 使用自己的主题） |

> 历史上的 `WidgetTheme` 类与 `IWidgetTheme` 接口已标记 `@deprecated`，**全部迁移到 `AppTheme`**。两者变量名兼容通过 `toLegacyCSSVariables()` 桥接，旧 CSS 变量（如 `--widget-background-color`）在新模型下仍可读到，无需改样式文件。

---

## 2. `AppTheme` 核心模型（`@widget-js/core`）

源码位置：`@widget-js/core` 的 `src/model/AppTheme.ts`

### 2.1 导入与构造

```ts
import { AppTheme, DefaultThemeDark, DefaultThemeLight, DefaultTheme } from '@widget-js/core'

// 默认暗色（等价于 new AppTheme() 不传参）
const t1 = new AppTheme()

// 从部分字段构造（lodash merge 深度合并，不会丢默认字段）
const t2 = new AppTheme({
  mode: 'light',
  colors: { primary: 'hsl(280 80% 60%)' },
  radius: { lg: '20px' },
})

// 从 JSON 字符串恢复（WidgetParams / localStorage 场景）
const t3 = AppTheme.fromJSON(JSON.stringify(t2))
```

构造器接受：
- `DeepPartial<IAppTheme>`：任意层级的字段覆盖，内部 `structuredClone(baseTheme)` + `lodash/merge` 深度合并
- `string`：JSON 字符串，失败时 fallback 到默认暗色主题

### 2.2 `IAppTheme` 结构

```ts
interface IAppTheme {
  useGlobalTheme?: boolean          // 是否跟随全局主题
  mode?: 'light' | 'dark'           // 明暗模式
  colors: ThemeColors               // 颜色 tokens（见下）
  radius: ThemeRadius               // 圆角 tokens：sm / md / lg / full
  typography: ThemeTypography       // 字体：fontFamily / fontSize
  shadow: ThemeShadow               // 阴影：sm / md / lg，每个含 offsetX/offsetY/blur
  spacing?: string                  // 基础间距
  customCSS?: string                // 附加 CSS 样式表，遵循层叠规则覆盖生成的变量
}
```

#### ThemeColors（17 个 color token，兼容 shadcn/ui 命名）

| 字段 | 含义 | 对应旧变量 |
|------|------|-----------|
| `background` / `foreground` | 页面背景 / 前景文字 | `--widget-background-color` / `--widget-color` |
| `card` / `cardForeground` | 卡片背景 / 文字 | — |
| `popover` / `popoverForeground` | 弹层背景 / 文字 | — |
| `primary` / `primaryForeground` | 主色 / 主色上的文字 | `--widget-primary-color` |
| `secondary` / `secondaryForeground` | 次色 / 次色上的文字 | — |
| `muted` / `mutedForeground` | 弱化色 / 弱化文字 | — |
| `accent` / `accentForeground` | 强调色 / 强调色上文字 | — |
| `destructive` / `destructiveForeground` | 危险操作色 | — |
| `border` / `input` / `ring` | 边框 / 输入框背景 / focus 环 | `--widget-border-color` / `--widget-divider-color` / `--widget-background-border-color` |
| `shadow` / `innerShadow` | 外阴影色 / 内阴影色 | `--widget-shadow-color` / `--widget-background-box-shadow-color` |

#### ThemeRadius / ThemeTypography / ThemeShadow

```ts
radius:   { sm: '6px', md: '10px', lg: '16px', full: '9999px' }
typography: { fontFamily: 'system-ui, sans-serif', fontSize: '14px' }
shadow:   {
  sm: { offsetX: '0', offsetY: '1px', blur: '2px' },   // 合成时 +var(--widget-colors-shadow)
  md: { offsetX: '0', offsetY: '4px', blur: '6px' },
  lg: { offsetX: '0', offsetY: '10px', blur: '20px' },
}
```

### 2.3 默认主题

- `DefaultThemeDark`：默认暗色，hsl(0 0% 10%) 背景
- `DefaultThemeLight`：继承暗色半径/阴影，覆盖 colors 为白色背景
- `DefaultTheme`：`=== DefaultThemeDark`（构造器不传 mode 时的 base）

### 2.4 序列化与反序列化

```ts
// → 序列化（写入 localStorage / KeyValueRepository）
const json = JSON.stringify(theme)
const theme2 = AppTheme.fromJSON(json)

// → CSS 变量 Record（默认前缀 --widget-）
theme.toCSSVariables()        // { '--widget-colors-primary': 'hsl(...)', ... }
theme.toCSSVariables('--my')  // 自定义前缀

// → :root { --widget-colors-xxx: yyy; ... } 字符串（全局注入用）
theme.toCSS(':root')

// → 从 CSS 文本（:root 块里的 --widget-* 变量）反向解析
const parsed = AppTheme.fromCSS(cssText)
```

`customCSS` 支持任意变量、普通选择器、`@media`、`@keyframes` 和 `@import`。`toCSS()` 把生成的变量与自定义样式一起输出，并把导入前缀放到合法位置；`fromCSS()`、`fromJSON()` 和 `copy()` 保留自定义部分的原文。`toCSSVariables()` 只返回结构化字段，不解析自定义样式中的覆盖值。

```ts
const theme = new AppTheme({
  customCSS: ':root { --my-accent: #a78bfa; } button:hover { opacity: 0.9; }',
})
AppTheme.validateCSS(theme.customCSS ?? '') // 语法错误时抛出异常
await AppApi.setThemeCSS(theme.toCSS())
```

从旧 CSS 恢复时，仅把最前面的普通 `:root` 块中已知变量转换为字段；未知变量、样式规则和条件规则继续保留，旧版变量会映射到对应字段。新旧变量同时出现时以新字段为准。自定义 CSS 若覆盖新变量，也要按需声明旧别名引用，例如 `--widget-primary-color: var(--widget-colors-primary)`。

`toCSSVariables()` 会同时输出新旧两套变量，**旧样式无需修改**：
- 新变量：`--widget-colors-primary` / `--widget-radius-lg` / `--widget-shadow-sm`
- 旧变量（`toLegacyCSSVariables()` 追加）：`--widget-primary-color` / `--widget-border-radius` / `--widget-padding` 等

### 2.5 注入 DOM

```ts
theme.injectCSS()              // 默认根元素；含 customCSS 时用样式表，否则写入行内变量
theme.injectCSS(customEl)      // 写入指定元素

theme.removeCSS()              // 清除注入的变量和自定义样式表
theme.removeCSS(customEl)
```

> Widget 侧通常**不直接**调用，交给 `useWidgetTheme` 自动管理；只有在纯 JS 非 React 场景才手动 injectCSS。

自定义 CSS 的选择器作用于整个文档；`injectCSS(customEl)` 不会为其自动改写作用域。需要隔离任意用户样式的预览时，使用独立文档（管理界面的主题预览使用 iframe）。

### 2.6 主题切换与拷贝

```ts
theme.setMode('light')          // 切换 light/dark，重置 colors + shadow 为对应基线
theme.setMode('dark')

const theme2 = theme.copy({                     // 浅拷贝 + 深度 partial 覆盖（内部 merge）
  colors: { primary: '#ff0000' },
  radius: { lg: '24px' },
})
```

---

## 3. React：`useWidgetTheme` Hook

源码位置：`@widget-js/react` 的 `src/hooks/use-widget-theme.ts`

### 3.1 基础用法

```tsx
import { useWidgetTheme } from '@widget-js/react'

export function MyWidget() {
  const { widgetTheme, setWidgetTheme, useGlobalTheme } = useWidgetTheme()

  // 读取 token：widgetTheme.colors.primary  / widgetTheme.radius.lg  / ...
  return <div style={{ borderRadius: widgetTheme.radius.lg }}>...</div>
}
```

### 3.2 内部行为

1. 通过 `useWidgetParams()` 取当前 widget 的 `id`，拼 localStorage key = `widget-theme/${id}`
2. 用 **`AppTheme.fromJSON`** 反序列化；读不到就用 options.defaultTheme 或 `new AppTheme()`
3. `theme` 变更：写回 localStorage（防重复写：对比字符串）
4. 跨标签/窗口同步：监听 `window.storage` 事件 + 250ms 轮询兜底（Electron 中 storage 事件不总触发）
5. 自动注入：
   - `useGlobalTheme === true` 时：**清除** 行内 style（让 Electron 的 insertCSS 全局 CSS 生效）
   - `useGlobalTheme === false` 时：`injectCSS()` 应用变量和可选的自定义样式
6. 卸载时清理监听与 interval

### 3.3 Options

```ts
interface UseWidgetThemeOptions {
  defaultTheme?: AppTheme          // localStorage 空时的默认值；默认 new AppTheme()
  immediate?: boolean              // mount 时是否立即 injectCSS；默认 true
  onThemeChanged?: (t: AppTheme) => void   // 主题变更回调
}
```

### 3.4 `useGlobalTheme()` 方法

```ts
const { useGlobalTheme } = useWidgetTheme()
// 1. 调宿主 AppApi.getThemeCSS() 拉取 Electron 保存的全局主题 CSS（:root { --widget-... } 文本）
// 2. 用 AppTheme.fromCSS(css) 解析后调用 setWidgetTheme 覆盖当前 widget 主题
await useGlobalTheme()
```

典型场景：配置页切换「使用全局主题」开关 → 调 `setWidgetTheme(theme.copy({ useGlobalTheme: true }))` 后再 `await useGlobalTheme()` 以同步当前全局值。

### 3.5 与 `useWidget` 的关系

`useWidget` 内部已经串起了主题、参数、数据等能力；**一般在页面入口调用一次 `useWidget()` 即可，不需要再单独 `useWidgetTheme()`**。只有：
- 自定义 hook 要单独拿 theme 但不想引整个 `useWidget`
- 非 widget 宿主环境（纯网页调试）里模拟主题

才直接用 `useWidgetTheme`。

---

## 4. React：`WidgetThemeForm` 配置表单组件

源码位置：`@widget-js/react` 的 `src/components/form/widget-theme-form.tsx`

配合 Widget 的配置视图 (`*-config-view.tsx`) 使用，让终端用户可视化编辑主题。

### 4.1 Props

```ts
interface WidgetThemeFormProps {
  themeOption: WidgetThemeOption  // 显示哪些字段（WidgetConfigOption 里声明）
  value: AppTheme                 // 当前主题值
  onChange?: (v: AppTheme) => void
  showSectionHeader?: boolean     // 是否显示「颜色 / 文字 / 背景」分区标题，默认 true
  className?: string
}
```

### 4.2 `WidgetThemeOption`（字段开关）

Widget 注册时通过 `WidgetConfigOption.themeOption` 声明，每个字段为 truthy 就显示对应输入：

| 字段 | 对应编辑项 | 写入的 AppTheme token |
|------|----------|---------------------|
| `useGlobalTheme` | 「使用全局主题」Switch（默认显示；传 `false` 强制隐藏） | `useGlobalTheme` |
| `primaryColor` | 主色调 颜色选择器 | `colors.primary` |
| `dividerColor` | 分割线 颜色选择器（带预设面板） | `colors.border` |
| `color` | 文字颜色 颜色选择器 | `colors.foreground` |
| `fontFamily` | 字体 下拉选择器 | `typography.fontFamily` |
| `fontSize` | 文字大小 滑块 `[min, max]`，默认 [6, 50] | `typography.fontSize` |
| `backgroundColor` | 背景颜色 颜色选择器 | `colors.background` |
| `backgroundBorderColor` | 背景边框 颜色选择器 | `colors.border` |
| `borderRadius` | 背景圆角 滑块（max=50px） | `radius.lg` |
| `backgroundBoxShadowColor` | 内阴影 颜色选择器 | `colors.innerShadow` |

**禁用联动**：只要 `useGlobalTheme` 不为 `false` 且当前 `value.useGlobalTheme === true`，下面三个分区都会整体隐藏。

### 4.3 在配置视图中使用

```tsx
import { WidgetEditDialog, WidgetThemeForm } from '@widget-js/react'
import { useWidget } from '@widget-js/react'

export default function ClockConfigView() {
  const { widgetConfig, saveWidgetConfig, widgetTheme, setWidgetTheme } = useWidget()

  return (
    <WidgetEditDialog
      onSave={() => saveWidgetConfig({
        ...widgetConfig,
        theme: widgetTheme,   // 持久化到 widgetConfig.theme（由上层写回 config.json / 存储）
      })}
    >
      <WidgetThemeForm
        themeOption={widgetConfig.themeOption}
        value={widgetTheme}
        onChange={setWidgetTheme}
      />
    </WidgetEditDialog>
  )
}
```

---

## 5. Electron 宿主：全局主题注入流程

源码位置：`packages/electron/src/manager/ThemeManager.ts`。窗口基类仅向 `themeManager.register(webContents)` 注册文档，IPC handler 委托 `getThemeCSS()` / `setThemeCSS()`，不自行读写主题或注入样式。

### 5.1 保存与注入

1. `setThemeCSS(css)` 校验输入和 CSS 语法，再串行写入原存储键 `AppApi.CONFIG_WIDGET_THEME_CSS`。
2. 更新已注册窗口：先插入新 CSS，再移除旧 CSS；空字符串只清理旧样式。单个关闭或失效的窗口不阻止其他窗口更新。
3. 窗口主文档导航时丢弃旧 CSS 标识，`did-finish-load` 后读取最新主题并重新应用；销毁窗口时移除注册记录。
4. 从未保存时返回 `new AppTheme().toCSS()`；已保存的空字符串保持为空。

使用 `AppApi.setConfig(AppApi.CONFIG_WIDGET_THEME_CSS, css)` 的旧调用同样经过 ThemeManager。无需新增 IPC channel 或修改 preload。

### 5.2 管理界面

「设置 → 全局主题」提供可视化和 CSS 两个编辑标签。草稿仅更新隔离预览，显式应用后才保存自定义 CSS；切换可视化字段仍保留已应用的 CSS。主题预设包括自定义 CSS，选择内置预设会清除旧的自定义内容。加载主题不会触发自动保存，加载失败可重试。

### 5.3 与 Widget 侧的协作关系

```
用户在「组件设置」勾选「使用全局主题」
  → widgetTheme.useGlobalTheme = true
    → useWidgetTheme 里 removeCSS()，移除 <html style="..."> 上的 widget 私有变量
      → Electron 侧 insertCSS 的全局 :root { --widget-... } 成为唯一来源

用户取消勾选
  → useGlobalTheme = false
    → useWidgetTheme injectCSS() 应用私有 localStorage 中的主题
      → 普通 token 使用行内变量；自定义样式按 CSS 层叠规则生效
```

---

## 6. 常见实现场景

### 场景 A：在 shadcn/ui 组件中直接消费变量

Tailwind 配置里把 `--widget-colors-*` 映射到 shadcn theme 即可：

```ts
// tailwind.config.ts（只展示关键片段）
colors: {
  border: 'hsl(var(--widget-colors-border) / <alpha-value>)',
  input:  'hsl(var(--widget-colors-input)  / <alpha-value>)',
  ring:   'hsl(var(--widget-colors-ring)   / <alpha-value>)',
  background: 'hsl(var(--widget-colors-background) / <alpha-value>)',
  foreground: 'hsl(var(--widget-colors-foreground) / <alpha-value>)',
  primary: {
    DEFAULT:   'hsl(var(--widget-colors-primary)          / <alpha-value>)',
    foreground:'hsl(var(--widget-colors-primary-foreground) / <alpha-value>)',
  },
  // ... secondary / muted / accent / destructive 同理
}
radius: {
  sm:   'var(--widget-radius-sm)',
  md:   'var(--widget-radius-md)',
  lg:   'var(--widget-radius-lg)',
  full: 'var(--widget-radius-full)',
}
```

### 场景 B：自定义 Widget 默认主题（不跟随暗色默认）

```ts
import { AppTheme, useWidgetTheme } from '@widget-js/react'

const myDefault = new AppTheme({
  mode: 'dark',
  colors: {
    background: 'rgba(20, 20, 40, 0.7)',   // 深蓝紫毛玻璃
    primary: 'hsl(160 80% 55%)',
  },
  radius: { lg: '24px' },
})

useWidgetTheme({ defaultTheme: myDefault })
```

### 场景 C：主进程变更全局主题后刷新所有 widget

```ts
// 1) 主进程：保存并重新注入 + 广播
const newCss = newAppTheme.toCSS(':root')
await KeyValueRepository.setString(AppApi.CONFIG_WIDGET_THEME_CSS, newCss)
for (const win of allBasePageWindows) {
  await win.injectThemeCSS()          // 重新 insertCSS
  win.browserWindow.webContents.send('APP_THEME_UPDATED')
}

// 2) 渲染进程：跟随全局的 widget 重新同步
window.addEventListener('message', (e) => {
  if (e.data === 'APP_THEME_UPDATED' && widgetTheme.useGlobalTheme) {
    useGlobalTheme()
  }
})
```

### 场景 D：CSS 中同时使用新旧变量（兼容迁移期）

```css
.my-card {
  background: var(--widget-colors-background, var(--widget-background-color, #fff));
  color:      var(--widget-colors-foreground, var(--widget-color, #000));
  border-radius: var(--widget-radius-lg, var(--widget-border-radius, 16px));
}
```

---

## 7. 迁移：`WidgetTheme` → `AppTheme` 对照

旧 `WidgetTheme`（`IWidgetTheme`）上的 11 个字段全部可以通过 `AppTheme` 的对应 token 表达，而且 `toLegacyCSSVariables()` 已自动输出旧变量，步骤：

| 旧 WidgetTheme 字段 | 新 AppTheme 位置 | 旧 CSS 变量 | 新 CSS 变量 |
|-------------------|----------------|-----------|-----------|
| `backgroundColor` | `colors.background` | `--widget-background-color` | `--widget-colors-background` |
| `color` | `colors.foreground` | `--widget-color` | `--widget-colors-foreground` |
| `primaryColor` | `colors.primary` | `--widget-primary-color` | `--widget-colors-primary` |
| `borderColor` / `dividerColor` / `backgroundBorderColor` | `colors.border` | `--widget-border-color` / `--widget-divider-color` / `--widget-background-border-color` | `--widget-colors-border` |
| `backgroundBoxShadowColor` | `colors.innerShadow` | `--widget-background-box-shadow-color` | `--widget-colors-inner-shadow` |
| `shadowColor` | `colors.shadow` | `--widget-shadow-color` | `--widget-colors-shadow` |
| `fontSize` | `typography.fontSize` | `--widget-font-size` | `--widget-typography-font-size` |
| `fontFamily` | `typography.fontFamily` | `--widget-font-family` | `--widget-typography-font-family` |
| `borderRadius` | `radius.lg` | `--widget-border-radius` | `--widget-radius-lg` |
| `padding` | `spacing` | `--widget-padding` | `--widget-spacing` |
| `useGlobalTheme` | `useGlobalTheme` | — | — |

代码迁移（推荐用 `AppTheme.copy(...)` 而非直接改字段）：

```diff
- const t = new WidgetTheme({ backgroundColor: '#000', primaryColor: '#0af' })
+ const t = new AppTheme({ colors: { background: '#000', primary: '#0af' } })
```

---

## 8. 检查清单（实现时过一遍）

- [ ] 导入路径：`import { AppTheme } from '@widget-js/core'`；React hook / 表单从 `@widget-js/react`
- [ ] 默认值：不传参数不要 `new AppTheme({} as any)`，直接 `new AppTheme()` 走 merge 合并默认值
- [ ] 持久化：Widget 级主题用 `JSON.stringify(theme)` 写 `widgetConfig.theme` / localStorage；全局级写 CSS 字符串（`:root{...}`）到 `CONFIG_WIDGET_THEME_CSS`
- [ ] 注入：跟随全局时 `useGlobalTheme=true` + 不手动 `injectCSS`；独立主题时 `useGlobalTheme=false`
- [ ] 迁移：旧样式文件中 `var(--widget-background-color)` 不需要改，`toLegacyCSSVariables()` 已兼容
- [ ] 表单：`themeOption` 里每个字段都 truthy 才展示；`useGlobalTheme=false` 或 `themeOption.useGlobalTheme=false` 时才开放分区
