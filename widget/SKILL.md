---
name: widget
description: Widget.js 桌面组件全流程技能：创建项目、生成组件模块、更新截图预览、文件权限申请。Invoke when user asks for widget-js related tasks (create project, new widget, preview screenshot, requestPermission / file permission dialog).
---

# Widget Skill（桌面组件全流程）

统一的 Widget.js 桌面组件开发技能，涵盖从项目初始化到组件开发再到预览截图、文件权限申请接入的完整工作流。

## When To Use

- 用户要新建 / 初始化 widget-js 桌面组件项目
- 用户要创建一个新的桌面组件 / Widget / 小部件模块
- 用户要求更新组件截图 / 截取组件预览图 / 刷新 preview 图片
- 用户提到任何与 widget-js 开发相关的操作
- 用户要对接「文件权限申请对话框」、使用 `FileApi.requestPermission` 读写真实用户文件 / 文件夹、捕获 `PERMISSION_DENIED` 异常

## 子功能模块（手册）

详细操作指南请查阅 `references/` 目录下的对应手册：

| # | 手册文件 | 功能 | 触发场景 |
|---|---------|------|---------|
| 01 | [01-create-project.md](./references/01-create-project.md) | 创建项目 | 用户要新建 widget-js 项目、初始化模板 |
| 02 | [02-new-widget.md](./references/02-new-widget.md) | 新建组件模块 | 用户要在项目中添加新的 widget 组件 |
| 03 | [03-update-preview.md](./references/03-update-preview.md) | 更新截图预览 | 用户要更新组件 preview 截图、同步 previewImage 字段 |
| 04 | [04-build-pack.md](./references/04-build-pack.md) | 打包编译与压缩包 | 用户要求打包、编译、执行 build:offline、生成 zip 压缩包、导出安装包 |
| 05 | [05-file-permission.md](./references/05-file-permission.md) | 文件权限请求 `requestPermission` | 用户要读 / 写真实用户文件或文件夹、处理 `PERMISSION_DENIED`、弹出对话框、解释三种按钮语义（拒绝 / 允许一次 / 同意） |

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

### 2. 调用对应手册

根据识别结果，打开 `references/` 下的对应手册，严格按照手册中的步骤执行。

### 3. 资源路径约定

| 原路径（已迁移前） | 新路径（合并后） |
|-------------------|----------------|
| `skills/create-widget/assets/template/react` | `skills/widget/assets/template/react` |
| `skills/create-widget/assets/template/vue` | `skills/widget/assets/template/vue` |

> 注意：执行操作时，**所有路径都应使用合并后的新路径**，不要再引用旧的 `skills/create-widget/` 路径。
