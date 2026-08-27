# 手册 01：创建 Widget.js 桌面组件项目

当用户要新建桌面组件（widget-js）项目时，使用本手册，通过复制模板文件夹的方式初始化项目，并根据用户意图完善组件包元信息（WidgetPackage）。

## When To Use

- 用户要新建 / 初始化 widget-js 桌面组件项目。
- 用户在找可用的 widget-js 项目模板（React/Vue）。

## What To Do

### 阶段 A：基础信息询问

1. 询问用户要在当前文件夹创建，还是指定一个目标文件夹（绝对/相对路径均可）。
2. 询问用户要用哪个模板：
   - React（推荐）
   - Vue（已弃用）
3. 询问用户是否使用 npmmirror 镜像（中国大陆用户推荐使用）。
4. 如果目标文件夹已存在且非空，询问是否允许覆盖（覆盖=清空目标文件夹内容后再复制）。
5. **根据用户意图推断组件包 title 与 description，并询问用户确认或修改：**
   - **推测 title**：结合用户项目名、组件用途（如「时钟」「待办清单」「天气面板」），默认给出中文标题，如「时钟组件包」「我的桌面组件集合」。写入 WidgetPackage 的 `title['zh-CN']` 字段。
   - **推测 description**：一句话概括组件包用途，例如「提供桌面时钟组件，支持多种主题与格式」。写入 WidgetPackage 的 `description['zh-CN']` 字段。
   - 示例话术：「根据你的需求，我猜这个组件包的标题叫『时钟组件包』，描述是『提供桌面时钟组件，支持多种主题与格式』，可以吗？需要修改吗？」
6. **询问用户组件包名（name），并明确格式要求：**
   - 格式：**纯小写字母 + 点号分隔**（reverse domain 命名法，不要包含数字以外的其他字符）。
   - 示例：`cn.example.widget`、`com.github.username.widgets`、`widgetjs.cn.clock`。
   - 推荐规则：`<顶级域名>.<二级域名>.<自定义标识>`，例如用户个人域名反写、或组织标识 + 项目标识。
   - 话术示例：「请给这个组件包取一个包名（name），格式为纯小写字母用点号分隔，比如 `cn.example.widget`，你想叫什么？」
   - **校验**：用户输入后必须校验是否符合 `^[a-z]+(\.[a-z]+)+$` 正则；若不符合（含大写、含下划线、不含分隔点等），提示重新输入。

### 阶段 B：复制模板文件

7. 根据选择，将技能资源目录中的模板内容复制到目标文件夹：
   - React：`skills/widget/assets/template/react`
   - Vue：`skills/widget/assets/template/vue`
8. 当用户选择使用 npmmirror 时，复制完成后在项目根目录创建/更新 `.npmrc`，添加：
   - `registry=https://registry.npmmirror.com`

### 阶段 C：更新 WidgetPackage 与相关配置文件

9. **更新目标项目中的 `widget.package.ts`**：
   - 典型路径：`<项目根>/widget.package.ts`（模板参考：`skills/widget/assets/template/react/widget.package.ts`）。
   - 更新以下字段（保持其他默认值不变，如 `requiredAppVersion`、`entry`、`hash`、`devOptions`）：
     - `name`：用户输入的包名（如 `cn.example.widget`）。
     - `title['zh-CN']`：用户确认后的标题（如「时钟组件包」）。
     - `description['zh-CN']`：用户确认后的描述（如「提供桌面时钟组件，支持多种主题与格式」）。
   - 其他字段（`author`、`homepage`、`remote.hostname`）保持模板中的占位提示不改动，留给用户后续按需完善。
   - 移除或保留模板中的 `// TODO 完善组件包信息` 注释均可，不影响运行。

10. **同步更新 `vite.config.ts` 中的 `zipName`**：
    - 路径：`<项目根>/vite.config.ts`（模板参考：`skills/widget/assets/template/react/vite.config.ts`）。
    - 读取 `widget({ zipName: 'xxx' })` 中的默认值（模板中是 `'test-widget'`），替换为根据包名派生的 kebab-case 名称。
    - 派生规则：取 `name` 的最后一段或组合最后两段，点号转连字符。例如：
      - `cn.example.widget` → `widget` 或 `example-widget`（优先取后两段：`example-widget`）
      - `com.github.myuser.clock` → `myuser-clock`
      - 如果包名只有两段（不推荐），就直接取第二段。
    - 若派生结果与模板默认 `test-widget` 相同或为空，则退化为 `package.json` 中的 `name` 字段值或用户输入的项目目录名 kebab-case。
    - 保持 `generateZip: offlineMode` 不变。

11. **同步更新 `package.json` 中的 `name` 字段**：
    - 路径：`<项目根>/package.json`（模板参考：`skills/widget/assets/template/react/package.json`）。
    - 将 `"name": "hello-widget"` 替换为与 `zipName` 相同或取包名末段的合理值，保持全小写 + kebab-case。例如 `cn.example.widget` → `"example-widget"`。

### 阶段 D：收尾与可选依赖安装

12. 告知用户项目已完成初始化，列出修改过的文件清单：
    - `widget.package.ts`（name / title / description）
    - `vite.config.ts`（zipName）
    - `package.json`（name）
    - （若选了镜像）`.npmrc`
13. 如用户需要，继续在目标项目根执行：

```bash
npm install
npm run dev
```

## Notes

- 优先直接完成复制与文件写入操作，而不是只给用户说明步骤。
- 只询问必要信息：目标路径、模板类型、是否允许覆盖、title/description 确认、**包名 name**。
- 包名 name 必须强制校验格式（纯小写字母 + 点号分隔，且至少有一个点），不接受其他字符。
- 不再使用 `npm create widget@latest` 方式创建项目。
- 模板资源已内置在当前技能的 `assets/template/` 目录下，优先从该目录读取。
