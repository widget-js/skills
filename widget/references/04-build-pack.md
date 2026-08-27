# 手册 04：打包编译与创建组件压缩包（Build & Pack）

当用户要求「打包组件」「编译项目」「执行 build」「生成离线包」「创建 zip 压缩包」「发布组件包」等类似需求时，使用本手册。核心流程：通过 `npm run build:offline`（或 `vite build --mode offline`）执行离线模式构建，由 `@widget-js/vite-plugin-widget` 插件自动生成组件 zip 压缩包，可直接用于 WidgetJS 桌面客户端安装或分发。

## When To Use

- 用户说「帮我把这个组件打包一下」「编译这个项目」
- 用户说「执行 build:offline」「生成离线构建产物」
- 用户说「创建组件压缩包」「打个 zip 包」「生成可安装的 widget 包」
- 用户说「准备发布这个组件」「导出安装包」
- 用户说「打包并安装到本地」「离线安装组件包到本地 WidgetJS」「把编译好的 zip 装到桌面客户端」

## 技能内可用资源与参考

### 关键配置文件（模板参考）

| 文件 | 作用 | 关键说明 |
|------|------|----------|
| `skills/widget/assets/template/react/package.json` | 定义 `build:offline` 脚本 | `scripts["build:offline"] = "vite build --mode offline"` |
| `skills/widget/assets/template/react/vite.config.ts` | Vite 构建配置，含 offline 模式逻辑 | `mode === 'offline'` 时 `base = './'`，且 `widget({ generateZip: true, zipName: 'xxx' })` |

### MCP 工具（WidgetJS 服务）

用于将编译好的 zip 包安装到本地 WidgetJS 桌面客户端。调用时严格遵守三段式：`LS` → `Read` → `run_mcp`。

| 工具 | 作用 | 关键参数 |
|------|------|----------|
| `widgetjs_install_package` | 从本地 zip 文件安装组件包到客户端（会弹出用户确认对话框，需用户手动点击确定后才会执行安装） | `path`（字符串，必填）：zip 文件的**绝对路径**，例如 `C:/packages/my-widget.zip` |
| `widgetjs_get_widgets` | 查询当前系统中已安装（可用）的组件包列表 | `response_format: "json"`（建议使用 json，便于程序化匹配验证安装结果） |

> 注意：调用 `widgetjs_install_package` 前必须先确保 WidgetJS 桌面客户端处于运行状态（否则 MCP 服务不可达）。该工具在安装成功后会自动重启同包名下正在运行的组件，并弹出系统通知。

### offline 模式构建的核心差异

与普通 `vite build`（`npm run build`）的区别：

| 维度 | 普通 build | offline build（build:offline） |
|------|-----------|-------------------------------|
| base 路径 | `/<widget-name>`（如 `/clock`），适合部署到 Web 服务器子路径 | `./`（相对路径），所有资源引用改为相对路径，产物可离线独立运行 |
| zip 压缩包 | 不生成 | `@widget-js/vite-plugin-widget` 自动生成 `<zipName>.zip` 于 `dist/` 同级或内部 |
| 用途 | 在线部署 / 开发联调 | 导出给 WidgetJS 桌面客户端安装 / 分发分享 |

## 主流程

### 步骤 1：定位前端项目根目录

判定标准同其他手册：存在 `package.json`、`vite.config.ts`（或 `.js`）、`public/widget.json`。

- 若当前工作区即为项目根，直接进入下一步。
- 若工作区包含多个项目，询问用户要操作哪一个。

### 步骤 2：检查项目配置完整性

#### 2.1 检查 package.json 是否包含 `build:offline` 脚本

读取 `<项目根>/package.json`，检查 `scripts` 字段：

- **存在** `build:offline`（值通常为 `"vite build --mode offline"`）：进入 2.2。
- **不存在** 但存在 `build`：提示用户「package.json 中未找到 `build:offline` 脚本，是否需要自动添加？」，若用户确认，则追加：
  ```json
  "build:offline": "vite build --mode offline"
  ```
  然后继续。
- **连 `build` 也不存在**：提示用户先补全 Vite 构建脚本后再重试。

#### 2.2 检查 vite.config.ts 的 offline 模式配置

读取 `<项目根>/vite.config.ts`（或 `.js`），确认以下两点：

1. **`base` 根据 `mode === 'offline'` 切换为 `'./'`**
   典型写法参考模板：
   ```ts
   export default defineConfig((config) => {
     const offlineMode = config.mode === 'offline'
     const base = offlineMode ? './' : '/clock'
     return { base, /* ... */ }
   })
   ```
   - 若缺失此逻辑：自动补全，将普通 base 与 `'./'` 做 conditional 切换。

2. **`widget` 插件配置了 `generateZip: offlineMode`**
   典型写法：
   ```ts
   widget({
     zipName: 'test-widget', // 建议使用项目名或组件包名，不含 .zip
     generateZip: offlineMode,
   })
   ```
   - 若 `widget` 插件未配置：提示用户 `@widget-js/vite-plugin-widget` 缺失，无法生成 zip，询问是否需要自动添加该插件（包括安装依赖和配置 vite.config）。
   - 若未设置 `generateZip`：自动补充 `generateZip: offlineMode`。
   - 若 `zipName` 为空或缺失：根据项目 `package.json` 的 `name` 字段自动填入（去除 scope，kebab-case）。

> 提示：修改 `vite.config.ts` 后，保持文件原有缩进与代码风格（import 顺序、括号位置等）。

### 步骤 3：确认依赖已安装

检查 `<项目根>/node_modules/` 目录是否存在且非空。若不存在或明显缺失：

1. 判断包管理器（同其他手册）：
   - `pnpm-lock.yaml` → `pnpm install`
   - `yarn.lock` → `yarn install`
   - 其他 → `npm install`
2. 以阻塞方式执行安装，完成后再进入构建步骤。

### 步骤 4：执行 offline 构建

#### 4.1 选择包管理器与命令

按锁定文件选择：

| 锁定文件 | 命令 |
|---------|------|
| `pnpm-lock.yaml` | `pnpm run build:offline` |
| `yarn.lock` | `yarn build:offline` |
| 其他 | `npm run build:offline` |

#### 4.2 以阻塞方式运行构建

在项目根目录（`cwd = 项目根`）以 `blocking=true`、`command_type=short_running_process` 执行构建命令。

> 注意：构建属于一次性编译过程，不要用 `web_server` 或非阻塞模式，必须等待完成拿到退出码。

#### 4.3 处理构建结果

- **退出码 0（成功）**：进入步骤 5。
- **退出码非 0（失败）**：
  1. 将终端输出的最后 30~50 行展示给用户。
  2. 若为依赖缺失：提示 `npm install` 后重试。
  3. 若为 TS / 语法错误：定位到首个报错文件与行号，告知用户具体位置。
  4. 若为 vite-plugin-widget 错误：按错误提示检查 `zipName` 是否含非法字符（建议只使用字母、数字、连字符）。

### 步骤 5：定位构建产物与 zip 包

构建成功后，按以下顺序查找产物：

1. **dist 目录**：`<项目根>/dist/`（Vite 默认输出目录；若 vite.config 配置了自定义 `build.outDir`，使用自定义路径）。
   - 检查 `dist/index.html` 是否存在且引用了正确的相对资源路径（base = './' 时，路径应类似 `./assets/xxx.js`）。

2. **zip 压缩包**：通常由 `@widget-js/vite-plugin-widget` 输出到以下位置之一：
   - `<项目根>/<zipName>.zip`（与 dist 同级）
   - `<项目根>/dist/<zipName>.zip`（在 dist 内部）
   
   搜索策略：
   - 在项目根下 glob 匹配 `**/*.zip`，排除 `node_modules/`。
   - 结合 `vite.config.ts` 中的 `zipName` 精确匹配文件名（如 `test-widget.zip`）。
   - 若找到多个 zip：取最近修改时间最新的那个。

### 步骤 6：（可选）根据用户意图安装组件包到本地 WidgetJS

#### 6.1 判断是否需要本地安装

根据用户自然语言中的以下信号，决定是否进入本地安装流程：

- **明确要求安装**：包含「安装到本地」「离线安装」「装到 WidgetJS」「导入客户端」「把这个包装上」等关键词 → 进入安装流程。
- **仅打包**：只说「打包」「编译」「生成 zip」但没提安装 → 跳过本步骤，直接进入步骤 7 汇报。
- **模糊场景**：「帮我打包好」「准备好能用」——可以询问用户一句：「需要顺便安装到本地 WidgetJS 桌面客户端吗？」，用户确认后再执行。

#### 6.2 前置条件检查

1. **确保 WidgetJS 桌面客户端正在运行**：
   - 尝试调用 MCP 的 `widgetjs_get_widgets`（json 格式）做一次连通性探测。
   - 若返回成功（`success: true`）：客户端正常，继续。
   - 若返回连接失败 / 超时：提示用户「请先启动 WidgetJS 桌面客户端后再重试，或跳过安装直接使用 zip」，并结束本子流程（不中断整体打包结果）。

2. **确认 zip 文件绝对路径**：
   - 取步骤 5 中定位到的 zip 文件路径，必须转换为**绝对路径**（Windows 下带盘符，如 `C:\Users\xxx\project\example-widget.zip`）。
   - 再次确认文件存在且大小正常（>10KB）；若不存在，重新查找或提示构建失败。

#### 6.3 调用 MCP 执行安装

严格遵循 MCP 三段式：
1. `LS` 列出 `mcp_widgetjs` 服务的 tools 目录。
2. `Read` 读取 `widgetjs_install_package.json` 的 schema（确认参数名 `path` 为必填）。
3. `run_mcp` 调用，参数：
   ```json
   { "server_name": "mcp_widgetjs", "tool_name": "widgetjs_install_package", "args": { "path": "<zip 文件绝对路径>" } }
   ```

> 重要提示：`widgetjs_install_package` **会在 Electron 客户端弹出用户确认对话框**，工具本身会阻塞等待直到用户手动点击「确定」或「取消」。因此调用前应先告知用户：「即将在 WidgetJS 客户端弹出安装确认对话框，请点击确定继续。」

#### 6.4 处理安装结果

- **成功（`success: true`）**：
  - 读取返回的 `packageName` 与 `version`。
  - 进入 6.5 做结果验证。

- **用户取消（message 含「canceled」或「取消」）**：
  - 告知用户「已取消安装，zip 包已保存在 `<path>`，可稍后手动导入」，跳过验证直接进入步骤 7。

- **失败（`success: false` / 报错）**：
  - 根据错误 message 给出明确指引：
    - zip 路径不存在 → 重新核对步骤 5 的路径。
    - zip 损坏 / 缺少必需内容 → 提示重新执行 `build:offline`。
    - 其他安装异常 → 将错误 message 原样展示给用户。
  - 不中断整体流程，仍然进入步骤 7 汇报构建产物（zip 仍然存在可用）。

#### 6.5 验证安装结果

调用 `widgetjs_get_widgets`（`response_format: "json"`），在返回的 `widgets[]` 中按 `packageName` 匹配步骤 6.4 的 `packageName`：

- **命中**（版本号与安装返回的 `version` 一致）：确认安装成功，记录命中的组件列表展示给用户。
- **未命中**：提示用户「安装工具返回成功但系统列表暂未刷新，可稍后在 WidgetJS 客户端中手动查看可用组件」，不算失败。

### 步骤 7：验证与向用户汇报

#### 7.1 构建产物验证清单

- [ ] `dist/` 目录存在且包含 `index.html`、`assets/` 等文件。
- [ ] `index.html` 中的资源引用为相对路径（`./assets/...`），确认 offline base 生效。
- [ ] zip 文件存在且大小 > 10KB（若只有几 KB，大概率是空包或构建异常）。

#### 7.2 汇报内容

向用户清晰说明：

1. **构建命令**：实际执行的命令（如 `npm run build:offline`）。
2. **dist 位置**：`<相对路径>/dist/`
3. **zip 包位置**：`<相对路径>/xxx-widget.zip`（绝对路径也附上，方便用户直接打开文件夹）。
4. **zip 包名**：与 `vite.config.ts` 中 `zipName` 对应。
5. **（若执行了本地安装）安装结果**：
   - 成功：`packageName` + `version` + 命中的组件列表（从 widgetjs_get_widgets 验证得到）
   - 用户取消：「用户取消安装，zip 已保存，可稍后手动导入」
   - 失败：具体错误 message + zip 仍然可用
6. **下一步建议**（可选）：
   - 「此 zip 包可直接在 WidgetJS 桌面客户端中导入安装」
   - 「如需自定义 zip 名称，修改 vite.config.ts 中 widget() 插件的 zipName 参数后重新构建」
   - 「如需部署到 Web 服务器而非离线使用，请使用 `npm run build`（不带 offline 模式）」
   - 「已安装到本地后，可在桌面添加组件（widgetjs_add_widget）即可使用该离线包」

## 异常与边界处理

| 场景 | 处理方式 |
|------|----------|
| `npm run build:offline` 脚本缺失 | 询问用户是否自动补全 `package.json` 中 `scripts.build:offline = "vite build --mode offline"` |
| vite.config 中 `widget()` 插件缺失 | 检查 `package.json` devDependencies 是否有 `@widget-js/vite-plugin-widget`；若无则安装并在 vite.config 中 import + plugins 数组添加 |
| offline 模式下 `base` 未切换为 `'./'` | 自动修改 vite.config，将 base 改为 `config.mode === 'offline' ? './' : '<原有 base>'` 的三元表达式 |
| zip 包未生成 | 检查 `widget({ generateZip: offlineMode })` 是否设置；检查构建日志中有无 zip 生成记录；确认 zipName 不含非法字符（空格、中文、斜杠等） |
| dist 目录与预期不符（outDir 自定义） | 从 vite.config 中读取 `build.outDir` 字段，使用自定义路径而非硬编码 `dist` |
| 构建中途 TypeScript 类型错误 | 提取首个错误的文件路径与行号，告知用户具体位置，不强行修改用户代码逻辑 |
| 用户只想要普通 build（不要 zip 不要 offline） | 使用 `npm run build` 而非 `build:offline`，并说明「普通构建 base 为绝对路径，适合部署到 Web；如需离线安装请使用 build:offline」 |
| 项目是 Vue 模板（已弃用） | 流程一致（package.json scripts 检查、vite.config offline 模式配置、构建），不额外区分框架 |
| 用户要求安装但 WidgetJS 客户端未启动（MCP 连接失败） | 提示用户启动客户端后重试，或改为只输出 zip 不安装；不因为安装失败而撤销已完成的构建产物 |
| `widgetjs_install_package` 返回用户取消 | 保留 zip，明确告知用户可稍后手动导入；不计入流程失败 |
| 安装成功但 `widgetjs_get_widgets` 中找不到新包 | 告知用户可能有延迟，建议在 WidgetJS 客户端中手动刷新/查看；zip 仍有效 |
| zip 路径含中文或空格导致安装失败 | 将 zip 复制到一个纯 ASCII 路径再调用安装，或提示用户修改输出路径（通过 zipName） |

## 常见自定义需求速查

### 修改 zip 输出文件名

编辑 `<项目根>/vite.config.ts` 中：

```ts
widget({
  zipName: 'my-awesome-widget', // 改这里，不要带 .zip
  generateZip: offlineMode,
})
```

### 修改 dist 输出目录

在 vite.config 的 `return {}` 内追加：

```ts
build: {
  outDir: 'build-output', // 自定义目录名
}
```

### 同时输出普通构建与 offline 构建

依次执行：
```bash
npm run build          # 产物输出到 dist/web（若自定义了 outDir）
npm run build:offline  # 产物输出到 dist/offline + zip 包
```
建议通过 vite.config 的 `build.outDir` 配合 mode 条件区分，避免互相覆盖。
