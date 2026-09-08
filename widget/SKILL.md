---
name: widget
description: Widget.js 桌面组件开发技能：创建项目和组件、构建打包、更新预览、文件权限，以及使用 @widget-js/core 与 @widget-js/react 的 API、模型、组件和 hooks。Invoke for widget-js development, React widget UI, package APIs, or file permission workflows.
---

# Widget Skill（桌面组件全流程）

统一的 Widget.js 桌面组件开发技能，涵盖项目初始化、组件开发、预览、构建、文件权限，以及 core/React 包的公开 API。

## When To Use

- 用户要新建 / 初始化 widget-js 桌面组件项目
- 用户要创建一个新的桌面组件 / Widget / 小部件模块
- 用户要求更新组件截图 / 截取组件预览图 / 刷新 preview 图片
- 用户提到任何与 widget-js 开发相关的操作
- 用户要对接「文件权限申请对话框」、使用 `FileApi.requestPermission` 读写真实用户文件 / 文件夹、捕获 `PERMISSION_DENIED` 异常
- 用户要使用 `@widget-js/core` 的宿主 API、模型、类型或工具
- 用户要使用 `@widget-js/react` 的容器、窗口、配置表单或 hooks

## 子功能模块（手册）

详细操作指南请查阅 `references/` 目录下的对应手册：

| # | 手册文件 | 功能 | 触发场景 |
|---|---------|------|---------|
| 01 | [01-create-project.md](./references/01-create-project.md) | 创建项目 | 用户要新建 widget-js 项目、初始化模板 |
| 02 | [02-new-widget.md](./references/02-new-widget.md) | 新建组件模块 | 用户要在项目中添加新的 widget 组件 |
| 03 | [03-update-preview.md](./references/03-update-preview.md) | 更新截图预览 | 用户要更新组件 preview 截图、同步 previewImage 字段 |
| 04 | [04-build-pack.md](./references/04-build-pack.md) | 打包编译与压缩包 | 用户要求打包、编译、执行 build:offline、生成 zip 压缩包、导出安装包 |
| 05 | [05-file-permission.md](./references/05-file-permission.md) | 文件权限请求 `requestPermission` | 用户要读 / 写真实用户文件或文件夹、处理 `PERMISSION_DENIED`、弹出对话框、解释三种按钮语义（拒绝 / 允许一次 / 同意） |
| 06 | [06-core-api-reference.md](./references/06-core-api-reference.md) | `@widget-js/core` 宿主 API | 用户要调用窗口、文件、存储、通知、组件、系统等 API |
| 07 | [07-core-models-utils.md](./references/07-core-models-utils.md) | core 模型、类型与工具 | 用户要定义 Widget/WidgetPackage、主题、参数、查询串或工具函数 |
| 08 | [08-react-api-reference.md](./references/08-react-api-reference.md) | `@widget-js/react` API | 用户要使用 React 容器、窗口、表单组件、宿主 hooks 或配置模型 |
| 09 | [09-widget-theme.md](./references/09-widget-theme.md) | Widget Theme 主题系统 | 用户要使用 AppTheme、配置 widget 主题表单、useWidgetTheme hook、全局/组件级主题切换、从 CSS 反序列化主题、迁移旧 WidgetTheme |

## 技能资源

- 项目模板位于 `skills/widget/assets/template/`
  - `react/`：React 模板（推荐）
  - `vue/`：Vue 模板（已弃用）

## 使用流程

### 1. 识别用户意图

根据用户的自然语言描述，判断对应哪个子功能：

- **创建项目**："新建项目"、"初始化 widget"、"创建模板" → 使用 01 手册
- **新建组件**："新增组件"、"加个 widget"、"创建时钟组件" → 使用 02 手册
- **更新截图**："更新预览"、"截图"、"刷新 preview" → 使用 03 手册
- **打包编译**："打包"、"编译"、"build"、"build:offline"、"离线构建"、"生成 zip"、"压缩包"、"导出安装包"、"发布组件" → 使用 04 手册
- **文件权限**："申请文件权限"、"requestPermission"、"写入文件前弹框"、"读取文件夹授权"、"PERMISSION_DENIED"、"对话框 允许一次 / 拒绝 / 同意"、"symlink 逃逸" → 使用 05 手册
- **Core API**："@widget-js/core"、窗口/文件/存储/通知/托盘/快捷键/组件 API → 使用 06 手册；涉及模型、类型或工具时再读取 07；文件授权细节再读取 05
- **主题系统**："主题"、"主题切换"、"widget-theme"、"AppTheme"、"WidgetTheme"、"useGlobalTheme"、"useWidgetTheme"、"主题表单"、"主题 CSS"、"dark/light 模式"、"颜色 token"、"WidgetThemeForm"、"主色调"、"背景色"、"毛玻璃"、"圆角"、"字体"、"injectCSS"、"主题迁移" → 使用 09 手册；需要宿主 API 配合时再读取 06，需要 React 表单细节时再读取 08
- **React API**："@widget-js/react"、React widget UI、wrapper、Window、配置表单、`useWidget` 或其他 hooks → 使用 08 手册；需要底层宿主 API 时再读取 06，涉及 core 模型时再读取 07，涉及主题主题细节时再读取 09

### 2. 调用对应手册

根据识别结果，打开 `references/` 下的对应手册，严格按照手册中的步骤执行。

### 3. 资源路径约定

| 原路径（已迁移前） | 新路径（合并后） |
|-------------------|----------------|
| `skills/create-widget/assets/template/react` | `skills/widget/assets/template/react` |
| `skills/create-widget/assets/template/vue` | `skills/widget/assets/template/vue` |

> 注意：执行操作时，**所有路径都应使用合并后的新路径**，不要再引用旧的 `skills/create-widget/` 路径。
