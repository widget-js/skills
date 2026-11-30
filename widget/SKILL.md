---
name: widget
description: Widget.js 开发：创建组件项目、构建打包、更新预览图，使用 @widget-js/core 和 @widget-js/react，接入文件与桌面权限、壁纸组件及权限管理，实现悬浮窗贴边隐藏。用于 Widget.js 组件、宿主接口和 React 组件界面的开发与维护。
---

# Widget Skill（桌面组件全流程）

先按任务选择下表中的手册。读取相关分支即可，无需一次加载全部参考文件。

## When To Use

- 用户要新建 / 初始化 widget-js 桌面组件项目
- 用户要创建一个新的桌面组件 / Widget / 小部件模块
- 用户要求更新组件截图 / 截取组件预览图 / 刷新 preview 图片
- 用户提到任何与 widget-js 开发相关的操作
- 用户要对接「文件权限申请对话框」、使用 `FileApi.requestPermission` 读写真实用户文件 / 文件夹、捕获 `PERMISSION_DENIED` 异常
- 用户要使用 `DesktopApi` 设置壁纸、部署壁纸组件、读取桌面列表或显示/隐藏原生图标
- 用户要实现宿主权限管理、撤销授权或维护通用权限表
- 用户要使用 `@widget-js/core` 的宿主 API、模型、类型或工具
- 用户要使用 `@widget-js/react` 的容器、窗口、配置表单或权限申请等 hooks
- 用户要读取文本或 JSON 文件、导入配置、管理异步加载状态或定时刷新数据
- 用户要实现跨窗口变更通知、按记录定时提醒、四边贴边、固定窗口尺寸或系统日期更新

## 子功能模块（手册）

详细操作指南请查阅 `references/` 目录下的对应手册：

| # | 手册文件 | 功能 | 触发场景 |
|---|---------|------|---------|
| 01 | [01-create-project.md](./references/01-create-project.md) | 创建项目 | 用户要新建 widget-js 项目、初始化模板 |
| 02 | [02-new-widget.md](./references/02-new-widget.md) | 新建组件模块 | 用户要在项目中添加新的 widget 组件 |
| 03 | [03-update-preview.md](./references/03-update-preview.md) | 组件预览 | 截图、更新 previewImage，或修复缩略图加载与放大查看 |
| 04 | [04-build-pack.md](./references/04-build-pack.md) | 打包编译与压缩包 | 用户要求打包、编译、执行 build:offline、生成 zip 压缩包、导出安装包 |
| 05 | [05-file-permission.md](./references/05-file-permission.md) | 文件权限请求 `requestPermission` | 用户要读 / 写真实用户文件或文件夹、处理 `PERMISSION_DENIED`、弹出对话框、解释三种按钮语义（拒绝 / 允许一次 / 同意） |
| 06 | [06-core-api-reference.md](./references/06-core-api-reference.md) | `@widget-js/core` 宿主 API | 用户要调用窗口、文件、存储、通知、组件、系统等 API |
| 07 | [07-core-models-utils.md](./references/07-core-models-utils.md) | core 模型、类型与工具 | 用户要定义 Widget/WidgetPackage、主题、参数、查询串或工具函数 |
| 08 | [08-react-api-reference.md](./references/08-react-api-reference.md) | `@widget-js/react` API | React 容器、窗口、表单、宿主 hooks；用 useFilePermission / useDesktopPermission 申请权限 |
| 09 | [09-widget-theme.md](./references/09-widget-theme.md) | Widget Theme 主题系统 | 用户要使用 AppTheme、配置 widget 主题表单、useWidgetTheme hook、全局/组件级主题切换、从 CSS 反序列化主题、迁移旧 WidgetTheme |
| 10 | [10-desktop-api.md](./references/10-desktop-api.md) | 桌面与壁纸 | DesktopApi、旧 WallpaperApi 迁移、壁纸授权与组件生命周期、桌面文件列表和图标显隐 |
| 11 | [11-permission-management.md](./references/11-permission-management.md) | 宿主权限管理 | PermissionApi、撤销、身份和有效期、通用权限表与旧数据迁移 |
| 12 | [12-developer-utils.md](./references/12-developer-utils.md) | 文件与异步加载工具 | FileUtils 文本/JSON 读取与导入、useAsyncTask、usePolling 定时刷新 |
| 13 | [13-react-project-patterns.md](./references/13-react-project-patterns.md) | 项目实践 hooks | 同源跨窗口消息、记录提醒、四边贴边、窗口尺寸守护、系统日期 |
| 14 | [14-edge-floating-window.md](./references/14-edge-floating-window.md) | 悬浮窗贴边实现 | 拖动吸附、边条唤醒、延迟缩回、多屏坐标、托盘显隐；复用番茄钟实现或迁移 Vue / React |

## 技能资源

- 模板路径以本 `SKILL.md` 所在目录为基准，位于 `./assets/template/`
  - `react/`：React 模板（推荐）
  - `vue/`：Vue 模板（已弃用）

## 使用流程

### 1. 识别用户意图

根据用户的自然语言描述，判断对应哪个子功能：

- **创建项目**："新建项目"、"初始化 widget"、"创建模板" → 使用 01 手册
- **新建组件**："新增组件"、"加个 widget"、"创建时钟组件" → 使用 02 手册
- **组件预览**：截图、更新 previewImage、缩略图加载闪烁或放大查看 → 使用 03 手册
- **打包编译**："打包"、"编译"、"build"、"build:offline"、"离线构建"、"生成 zip"、"压缩包"、"导出安装包"、"发布组件" → 使用 04 手册
- **文件权限**："申请文件权限"、"requestPermission"、"写入文件前弹框"、"读取文件夹授权"、"PERMISSION_DENIED"、"对话框 允许一次 / 拒绝 / 同意"、"symlink 逃逸" → 使用 05 手册
- **桌面与壁纸**：DesktopApi、旧 WallpaperApi 迁移、设置壁纸、壁纸组件、桌面图标 → 使用 10 手册
- **权限管理**：宿主设置页列举/撤销授权、授权有效期、权限表迁移 → 使用 11 手册
- **React 权限申请**：`useFilePermission`、`useDesktopPermission`、授权按钮的请求状态和错误处理 → 使用 08 手册；文件范围规则见 05，桌面操作见 10
- **文件与数据加载**：文本/JSON 读取、文件导入、`FileUtils`、`useAsyncTask`、`usePolling` → 使用 12 手册；涉及文件授权时再读 05
- **项目实践 hooks**：`useCrossWindowChannel`、`useReminderScheduler`、`useEdgeWindow`、`useWindowSizeGuard`、`useSystemDate` → 使用 13 手册；宿主 IPC/广播监听见 08
- **悬浮窗贴边**：拖动吸附、移出缩回、移入弹出、托盘恢复，或复用番茄钟窗口交互 → 使用 14 手册；React hook 参数见 13
- **Core API**："@widget-js/core"、窗口/文件/存储/通知/托盘/快捷键/组件 API → 使用 06 手册；涉及模型、类型或工具时再读取 07；文件授权细节再读取 05
- **主题系统**："主题"、"主题切换"、"widget-theme"、"AppTheme"、"WidgetTheme"、"useGlobalTheme"、"useWidgetTheme"、"主题表单"、"主题 CSS"、"dark/light 模式"、"颜色 token"、"WidgetThemeForm"、"主色调"、"背景色"、"毛玻璃"、"圆角"、"字体"、"injectCSS"、"主题迁移" → 使用 09 手册；需要宿主 API 配合时再读取 06，需要 React 表单细节时再读取 08
- **React API**："@widget-js/react"、React widget UI、wrapper、Window、配置表单、`useWidget` 或其他 hooks → 使用 08 手册；需要底层宿主 API 时再读取 06，涉及 core 模型时再读取 07，涉及主题主题细节时再读取 09

### 2. 调用对应手册

根据识别结果，打开 `references/` 下的对应手册，严格按照手册中的步骤执行。

### 3. 核对与验证

- 核对当前项目的框架、SDK 根入口导出和 TypeScript 类型，保留用户选择的技术栈。新增接口要求 SDK 与宿主同时实现。
- 遇到缺少导出时，检查依赖解析、构建产物和开发服务器缓存，不通过伪造桥接调用绕过版本或权限约束。
- `widget.name` 是组件身份，`widget.getTitle(language)` 是显示名称。界面显示本地化标题，权限请求的真实调用者由宿主确定。
- React 页面优先通过 `useFilePermission`、`useDesktopPermission` 管理申请状态；底层分别调用 FileApi、DesktopApi。PermissionApi 是宿主权限管理接口，不是普通组件自授权限的入口。
- 按任务验证所改行为并汇报结果；需要重建 SDK、重启宿主或用户处理宿主对话框时说明具体原因。
