# dsh-session-status

在 DeepSeek Harness 的侧边栏会话列表和会话面板「子智能体」活动列表中，按 Agent 当前状态给行加上不同的动态卡片与描边。

![original wave-card icon](icon.svg)

## 能力

- 按会话独立显示十种状态：模型输出中、文件操作、CUA、工具调用、派发子代理、执行命令、PTC 源代码运行中、等待审批/互动、未读的错误、完成任务。
- “完成任务”严格对齐 DSH 的未读小绿点：`completionUnread === true` 且未失败；已读后消失。失败且未读（`completionFailed === true`）改由深红的「未读的错误」显示；都不是全部历史成功会话常驻。
- 工具分类同时覆盖普通 `tool/call` 与面向 PTC `run_code` 的嵌套子调用。
- 细分工具类：`subagent` / `subagent_fork` 显示黄色「派发子代理」；只有前台等待完成的 `pwsh`、`bash` 与 `terminal_send` 等命令，或模型正在调用 `job_output` 时才显示深蓝色「执行命令」；带 `run_in_background: true` 的命令或其它工具保留洋红色。两者复用工具调用的波纹与旋转描边。
- `completionUnread && completionFailed` 的失败且未读会话显示深红「未读的错误」；已读后消失。
- 仅在运行 `run_code` 且尚未派发任何子工具调用时，显示**红色 PTC 源代码态**，其余动效与工具调用完全一致；一旦出现子调用，按 CUA > 文件 > 子代理 > 命令 > 其它工具着色。
- 只给非归档且有状态的会话行及会话面板的「子智能体」活动行加动画；不使用全局浮层，也不替换宿主组件。
- 子代理列表的每一行读取该子会话的实时状态，使用与侧栏相同的十态颜色、波纹/描边；行内原有的状态图标、跳转、侧栏打开与停止按钮保持不变。
- 在 DSH 原生会话悬浮窗（`sidebar.session.row.hover`）中显示状态类型名称与描述，并在悬浮窗保持打开时随状态实时更新。描述优先采用工具调用里的模型审查字段 `arguments.description`，否则依次回退到文件路径、工具名、默认文案。
- 使用明亮高饱和的 `light-dark()` 色板；亮色卡片所有背景层的 alpha 一起降到原来的 10%（底色 10%、floor 2%、模型波峰 5%、工具 5%、文件 5/3%、审批径向峰值 ×0.10），非常通透；此外还叠加一层 22% 白色静态层，让亮色卡片有轻微过曝感。模型输出与工具调用以**容器宽为波长**无缝循环。
- 等待审批/互动现在与其它状态一样使用完整四边的淡橙描边（不再是仅左右渐隐边）。
- 暗色主题内部为 **80% 不透明度的 accent 实色填充**，保留峰值 18% 的白色高光叠层（文件第二层 12%）。边缘只保留**外发光**（外加描边/旋转环），去掉了内发光与毛玻璃。无配置项，不发起模型请求。

## 快速开始

在 DSH 的 **插件** 页添加本地插件目录，或由 Agent 调用 `plugin_manager` 的 `install_bundle`：

```text
install_bundle
target: <本仓库目录>
```

安装后刷新页面。会话一运行或完成，对应行就会显示动画；关闭插件后所有装饰立即移除。

## 文档索引

- [使用与状态规则](docs/usage.md)
- [动画设计](docs/design.md)
- [边界与限制](docs/boundaries.md)
- [验证清单](docs/verification.md)
- [十态动画预览](preview/index.html)（独立 HTML，浅/深色切换）
- [安装 SKILL.md](SKILL.md)

## 开发与打包

```sh
npm test
node scripts/pack.mjs
```

打包产物在 `dist/`：插件 tgz 与含 `SKILL.md`、参考文档和插件 tgz 的 skill zip。

## 环境要求

- DeepSeek Harness `0.3.0-rc.2` 或同一 0.3 系列。
- 桌面端或支持 `:has()`、`@property` 的 Chromium 系 Web 版。

## 许可证

MIT © 2026 Qeggs
