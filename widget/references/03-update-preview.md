# 手册 03：更新组件截图预览（Widget Preview）

当用户要求「更新组件截图 / 截取组件预览图 / 刷新 preview 图片」等类似需求时，使用本手册。核心流程：调用 MCP 协议的 WidgetJS 服务对已部署（已添加到桌面）的组件窗口进行截图，保存 PNG 到项目 `public/preview/` 目录，并同步更新 `widget.json` 与组件声明文件 `xxx.widget.ts` 中的 `previewImage` 字段。

## When To Use

- 用户说「帮我更新一下 Xxx 组件的截图 / 预览图」
- 用户说「给 Xxx 组件截个图保存到项目里」
- 用户说「把组件当前显示效果同步到 previewImage」

## 技能内可用资源与工具

### MCP 工具（WidgetJS 服务）

使用前必须先确保 IDE 已正确配置 MCP（见「前置流程」）。调用时严格遵守三段式：`LS` → `Read` → `run_mcp`。

| 工具 | 作用 | 关键参数 |
|------|------|----------|
| `widgetjs_get_deployed_widgets` | 读取当前已添加到桌面的组件列表 | `response_format: "json"`（建议使用 json，便于程序化匹配） |
| `widgetjs_screenshot_widget` | 对指定组件窗口截图并保存为 PNG | `widgetName`（组件唯一标识，不是显示标题）；`savePath`（**绝对路径**，目录必须已存在且可写） |
| `widgetjs_get_widgets` | 读取系统中已安装（可用）的组件包列表（用于确认是否安装了目标组件包） | `response_format: "json"` |
| `widgetjs_add_widget` | 将组件添加到桌面（会弹出用户确认对话框，需用户手动点击确定） | `widgetName`；`deployMode: "NORMAL"`（或数字 `1`） |

## 前置流程 A：确保 Vite 开发服务已启动

组件窗口的渲染内容来自前端项目的 Vite dev server（默认端口 5173）。如果 dev server 未启动，组件会显示为空白或报错，截图也就失去意义。因此在进入主流程前必须先确认 dev server 在运行。

### A1. 定位前端项目根并读取 package.json

- 项目根的判定标准同「步骤 1.1」：存在 `package.json`、`vite.config.ts` / `vite.config.js`、`public/widget.json`。
- 读取 `<项目根>/package.json`，确认 `scripts.dev` 字段存在（通常是 `"dev": "vite"` 或 `"dev": "vite --port 5173"` 等）。如果 `scripts.dev` 缺失，提示用户「package.json 中未找到 dev 脚本，请先补全后再重试」。

### A2. 读取 Vite 配置，确认 dev server 端口

- 读取 `<项目根>/vite.config.ts`（或 `.js`），解析 `server.port` 字段；若未显式配置则默认 **5173**。
- 记录 `devUrl = http://127.0.0.1:<port>/`。

### A3. 检测 dev server 是否可访问

向 `devUrl` 发起一次轻量 HTTP 请求（`fetch` / `HEAD` 均可），满足以下任一条件即可视为已启动：

- 返回 HTTP 200 / 304 / 404（表示端口有服务在监听，而不是拒绝连接）。
- 返回体里含有 Vite 注入的 `<script type="module" src="/@vite/client">` 标记。

如果请求**成功**：跳过 A4，直接进入「前置流程 B」。

如果请求**失败**（连接被拒绝 / 超时）：执行 A4 启动 dev server。

### A4. 启动 `npm run dev`（或对应包管理器）

1. 先判断使用哪个包管理器：
   - 若项目根存在 `pnpm-lock.yaml` → `pnpm dev`
   - 若存在 `yarn.lock` → `yarn dev`
   - 其他情况默认 → `npm run dev`
2. 在项目根目录以**非阻塞方式**（`blocking=false`，`command_type=web_server`）启动，给 `wait_ms_before_async=3000` 或更长一点，预留编译时间。
3. 启动命令示例：
   ```bash
   # 以默认 npm 为例（cwd 必须是项目根）
   npm run dev
   ```
4. 启动后轮询 `devUrl`，**最多等待 30 秒**，每 2 秒重试一次：
   - 一旦返回 200/304/404 或检测到 Vite 标识，视为成功。
   - 超过 30 秒仍不可达：将终端日志最后几行展示给用户，并提示「dev server 启动失败或超时，请手动修复后再重试」，结束流程。

> 注意：如果用户已有多个 dev server 进程在跑，优先匹配当前项目配置的端口；如果端口冲突且配置的 `server.port` 被占用，Vite 会自动递增端口（5173 → 5174 → ...），此时应根据启动终端输出中的 `Local: http://...:<port>/` 行提取实际端口，再更新 `devUrl`。

## 前置流程 B：检查并配置 IDE 的 MCP Server

执行任何截图操作前，先确认用户 IDE（Trae / Cursor / Codex / Claude Code / VS Code 等）是否配置了 `widgetjs` MCP 服务。

### B1. 检查是否已配置

不同 IDE 的 MCP 配置文件位置略有差异，常见位置：

| IDE | 配置文件路径（Windows） |
|-----|-------------------------|
| Trae | `%APPDATA%\Trae\User\globalStorage\mcp.json` 或 `%USERPROFILE%\.trae\mcps\settings.json` |
| Cursor / VS Code | `%APPDATA%\Code\User\globalStorage\mcp.json` 或 `Cursor` 对应目录 |
| Claude Code | `%USERPROFILE%\.claude\mcp.json` |
| Codex / Windsurf | 参考对应文档，通常在 `%APPDATA%` 下的 IDE 目录内 |

打开对应配置文件，查找是否存在如下结构（键名必须是 `widgetjs`）：

```json
{
  "mcpServers": {
    "widgetjs": {
      "transport": "streamableHttp",
      "url": "http://127.0.0.1:3606/mcp"
    }
  }
}
```

- 若已存在且完全一致：跳过本步骤。
- 若键名不是 `widgetjs`、或 `transport/url` 不一致：按上覆盖写入正确配置。
- 若文件不存在 / `mcpServers` 字段不存在：创建文件并追加上述结构。

### B2. 配置完成后

告知用户：「请重启 IDE 使 MCP 配置生效，之后再次发送更新截图的请求」。如 IDE 已在运行且 MCP 已可用，直接进入主流程。

> 注意：WidgetJS 桌面客户端必须处于运行状态（否则 `http://127.0.0.1:3606/mcp` 不可达）。调用 MCP 工具失败时，先提示用户确认桌面客户端已打开。

## 主流程（以用户要求「更新时钟组件截图」为例）

> 各步骤中的「时钟 / 时钟组件」为占位符，实际以用户输入的组件名称为准。

### 步骤 1：定位项目、读取 widget.json、匹配目标组件

#### 1.1 定位前端项目根目录

通常：

- 当前工作区即是项目根。
- 如果工作区里有多个项目，先询问用户「要操作哪个项目」。
- 项目根目录特征：存在 `package.json`、`vite.config.ts`、`public/` 目录，且 `public/widget.json` 或子目录里存在 `widget.json`。

#### 1.2 读取并解析 `public/widget.json`

典型路径：`<项目根>/public/widget.json`（参考：`skills/widget/assets/template/react/public/widget.json`）。

读取其 `widgets` 数组，每一项结构大致如下：

```json
{
  "name": "cn.example.widget.clock",
  "title": { "zh-CN": "时钟" },
  "description": { "zh-CN": "Hello world!" },
  "previewImage": "/preview_clock.png",
  "path": "/widget/clock",
  "..."
}
```

#### 1.3 匹配用户指定的组件，提取 `widgetName`

根据用户自然语言中的关键词（如「时钟」），对 `widgets[]` 中每个 item 做如下匹配：

- 匹配 `title['zh-CN']` / `title` 中的中文或英文关键词
- 匹配 `description['zh-CN']` / `description` 中的关键词
- 匹配 `name` 末尾的标识段（如 `.clock`）

命中**唯一**一项后，取出其 `name` 字段作为后续 MCP 调用的 `widgetName`（例如 `cn.example.widget.clock`）。

- 若命中 0 项：告知用户未找到匹配组件，列出 `widgets[]` 中的所有 `title + name` 供用户确认。
- 若命中多项：列出候选（`title + name + description`）让用户二选一。

### 步骤 2：确认该组件已被部署（已添加到桌面）

调用 MCP 工具 `widgetjs_get_deployed_widgets`，参数：`response_format: "json"`。

在返回的 `deployedWidgets[]` 中，查找 `name === widgetName`（或匹配 `packageName + widgetName` 组合）的项：

- **命中**：组件已在桌面运行，进入下一步截图。
- **未命中**：
  1. 先调用 `widgetjs_get_widgets`（json 格式）确认系统中是否安装了该组件包；若包都未安装，提示用户「请先构建并安装/注册组件包后再重试」。
  2. 若包已安装但未添加到桌面，使用 `widgetjs_add_widget` 添加（`deployMode: "NORMAL"` 或 `1`），并告知用户「请在弹出的对话框中点击确定以添加组件到桌面，添加完成后回复『继续』」，等待用户确认后再回到本步骤重新检查 deployed 列表。

### 步骤 3：执行截图，保存到 `public/preview/`

#### 3.1 准备保存路径与目录

- 截图目录：`<项目根>/public/preview/`
- 若目录不存在：`fs.mkdirSync(dir, { recursive: true })` 创建。
- 文件名规则：根据组件名的尾段（kebab-case）生成，如 `cn.example.widget.clock` → `preview-clock.png`；若用户明确指定文件名则使用用户指定名。
- 最终 **绝对路径**：`<项目根>/public/preview/preview-clock.png`（Windows 反斜杠或正斜杠均可，保持绝对路径）。

#### 3.2 调用截图工具

调用 MCP 工具 `widgetjs_screenshot_widget`，参数：

- `widgetName`：第 1 步匹配到的完整 name（如 `cn.example.widget.clock`）
- `savePath`：上面准备好的**绝对路径**

成功返回后（`success: true`），得到 `savePath`。

- 若失败（窗口未找到 / 写入失败）：根据错误信息给出明确指引，例如「组件窗口未检测到，请先将组件添加到桌面并保持显示」。

### 步骤 4：更新两处 `previewImage` 字段

截图完成后，需要同步修改两处配置，保证预览图片路径一致。

#### 4.1 更新 `public/widget.json` 中对应组件项

在 `widgets[]` 中定位到刚才匹配的那一条，修改其 `previewImage` 为新的 URL 路径：

- 旧：`"/preview_clock.png"`
- 新：`"/preview/preview-clock.png"`（相对于 `public` 目录的路径，前端构建后可通过根路径访问）

直接 JSON 序列化回写或精准 Edit。回写时保持其他字段、顺序、缩进风格一致。

#### 4.2 找到并更新对应组件声明文件 `xxx.widget.ts`

在 `<项目根>/src/widgets/` 下，根据 `widgetName` 尾段（如 `clock`）查找对应目录与文件：

- 典型路径：`<项目根>/src/widgets/clock/clock.widget.ts`（参考样例：`skills/widget/assets/template/react/src/widgets/clock/clock.widget.ts`）

文件中通常存在如下结构：

```ts
const ClockWidget = new Widget({
  name: '.clock',
  previewImage: '/preview_clock.png',
  // ...
})
```

将其中的 `previewImage` 字符串改为与 `widget.json` 相同的新路径：`'/preview/preview-clock.png'`。

> 注意：`xxx.widget.ts` 里的 `name` 可能是短名（如 `.clock`），而 `widget.json` 里是完整名（如 `cn.example.widget.clock`），匹配时以目录名 / 文件名为线索。

### 步骤 5：验证与收尾

1. 检查保存路径下 PNG 文件是否存在、文件大小非 0。
2. 检查 `widget.json` 与 `xxx.widget.ts` 中的 `previewImage` 是否保持一致。
3. 向用户汇报：
   - 截图保存位置（相对项目路径即可）
   - 修改过的文件列表
   - 新的 `previewImage` 值
   - （可选）提示用户可以提交变更或重新构建项目查看预览。

## 异常与边界处理

| 场景 | 处理方式 |
|------|----------|
| Vite dev server 启动超时或失败（超过 30 秒仍不可达） | 输出 dev server 终端最后若干行日志，提示用户手动修复编译/端口/依赖问题后再重试 |
| package.json 中缺少 `scripts.dev` | 提示用户先在 package.json 中补全 dev 脚本（如 `"dev": "vite"`）后再执行 |
| MCP 调用失败（`http://127.0.0.1:3606/mcp` 不可达） | 提示用户「请确认 WidgetJS 桌面客户端已启动，并确认已正确配置 MCP 且 IDE 已加载」 |
| `widgetjs_get_deployed_widgets` 里找不到目标组件 | 按步骤 2 处理：查可用包 → 引导用户添加组件到桌面 |
| `widget.json` 中匹配到多个候选组件 | 列出候选 `title/name/description`，让用户确认具体是哪一个 |
| `public/preview/` 写入权限错误 | 告知具体错误；必要时引导用户换目录或手动解除占用 |
| `previewImage` 已指向相同路径但用户仍要求更新 | 不跳过，仍然覆盖保存截图（图片内容会变，路径可以不变） |
| 找不到对应 `xxx.widget.ts` 文件 | 列出 `src/widgets/` 下的目录让用户指定；或提示路径并只更新 `widget.json`，同时在最终汇报中注明未找到 widget.ts |
| Vite 默认端口被占用导致 dev server 启动到了其他端口 | 从启动输出中解析 `Local: http://127.0.0.1:<port>/` 的实际端口，用实际端口重试连通性；不要强制假定一定是 5173 |
