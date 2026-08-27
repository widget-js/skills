# 手册 02：新建 Widget 组件模块

当用户要"创建一个桌面组件 / Widget / 小部件"时，使用此手册在 `skills/widget/assets/template/react/src/widgets/` 下生成一个新的组件模块（声明、视图、配置页、路由并接入路由框架）。实现组件时需要考虑响应式设计，因为用户可能会拉伸组件尺寸，布局和内容展示要能随组件宽高变化自适应调整。

## 运行流程

### 1) 询问用户信息

依次询问：

1. 组件名叫什么（中文或英文都可）。
2. 组件是否可以自定义设置（是否需要配置页）。

### 2) 生成英文 kebab-case 名称与目录

1. 将用户输入的组件名翻译成英文（例如：时钟 -> clock）。
2. 生成 kebab-case 形式的模块名：`<english>-widget`（例如：`clock-widget`）。
3. 生成 widgets 目录名：`<english>`（例如：`clock`）。
4. 之后的所有示例与文件名都以 `clock-widget` 作为实例进行演示。

最终目录结构（以 clock 为例）：

- `skills/widget/assets/template/react/src/widgets/clock/clock.widget.ts`
- `skills/widget/assets/template/react/src/widgets/clock/clock-widget-view.tsx`
- `skills/widget/assets/template/react/src/widgets/clock/clock-config-view.tsx`（可选）
- `skills/widget/assets/template/react/src/widgets/clock/clock-widget-routes.ts`

### 3) 创建组件声明文件

创建 `skills/widget/assets/template/react/src/widgets/<english>/<english>.widget.ts`。

参考文件：

- `skills/widget/assets/template/react/src/widgets/clock/clock.widget.ts`

要求：

- `path` 代表组件路由（组件展示页路由）。
- `configPage.path` 代表组件设置页面路由。
- 如果用户选择"不可自定义设置"，则 `configPage` 留空（或不填 `configPage` 字段）。
- `name` 使用唯一命名空间（可参考 `.clock` 的形式）。
- `title/description/keywords/width/height` 等按组件意图合理填写。
- `width/height/minWidth/maxWidth/minHeight/maxHeight` 表示组件占用的网格尺寸倍数，不是像素值。默认单个网格尺寸为 `100px`，例如 `width: 3` 表示宽度为 `3 * 100 = 300px`。AI 需要根据用户意图或设计图，换算并填写合适的网格数字。

### 4) 创建组件展示页

创建 `skills/widget/assets/template/react/src/widgets/<english>/<english>-widget-view.tsx`。

参考文件：

- `skills/widget/assets/template/react/src/widgets/clock/clock-widget-view.tsx`

要求：

- 具体功能不要强行照抄时钟；按组件名推测用户意图生成合理 UI 和逻辑。
- 仍然遵循模板已有的代码风格（React + hooks + 现有 UI 组件 / styled-components 的使用方式）。

### 5) 如果支持自定义设置：创建配置页

当用户选择"可以自定义设置"时，创建：

- `skills/widget/assets/template/react/src/widgets/<english>/<english>-config-view.tsx`

参考文件：

- `skills/widget/assets/template/react/src/widgets/clock/clock-config-view.tsx`

要求：

- 配置项内容按组件名推测用户意图生成，不一定是时钟配置。
- 必须保留以下结构与行为（固定保留，不要改动意图）：

```tsx
<TabsContent
  value="theme"
  className="rounded-xl border bg-card p-6 shadow-sm"
>
  <WidgetThemeForm
    showSectionHeader={false}
    themeOption={clockThemeOption}
    value={widgetTheme}
    onChange={setWidgetTheme}
  />
</TabsContent>
```

注意：

- 其中 `themeOption` 对象可根据组件需求调整，但 `WidgetThemeForm` 的渲染结构保持一致。

### 6) 创建组件路由文件

创建 `skills/widget/assets/template/react/src/widgets/<english>/<english>-widget-routes.ts`。

参考目标内容：

- `skills/widget/assets/template/react/src/widgets/clock/clock-widget-routes.ts`

要求：

- `path` 取自 `Widget.path`。
- 如果存在配置页：添加第二条 route 指向 `Widget.configPage.path`。
- 如果不存在配置页：仅保留展示页 route。

### 7) 接入路由框架（react-router）

在 React 模板中，路由聚合位于：

- `skills/widget/assets/template/react/src/widgets/widget-router.ts`

操作要求：

1. 参考 `ClockWidgetRoutes` 的接入方式，新增：
   - `import <Xxx>WidgetRoutes from './<english>/<english>-widget-routes'`
   - `import <Xxx>Widget from './<english>/<english>.widget'`
2. 将新 Widget 追加到 `widgets` 数组。
3. 将新 Routes 展开追加到 `widgetRoutes` 数组。
4. 如需确认整体路由入口，搜索项目里 `useRoutes` 的使用位置（例如 `skills/widget/assets/template/react/src/App.tsx`），确认 `widgetRoutes` 已被合并进总路由。

## 输出验收

- `skills/widget/assets/template/react/src/widgets/<english>/` 下新增文件齐全，TypeScript 编译通过。
- 可在路由中访问组件展示页；如果有配置页，配置页路由可打开且主题配置区域正常显示。
