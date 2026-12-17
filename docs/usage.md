# 使用与状态规则

## 判定顺序

每个会话行独立求值，优先级从高到低：

1. **等待审批/互动**：`useSessionStatus` 的 `pendingInteraction` 非空。审批、提问题、计划审查都使用这一态。
2. **CUA**：会话运行中，任一活跃工具名匹配 `cua`、`cua_*`、`computer-use`、`mcp__cua_*`。
3. **文件操作**：会话运行中，任一活跃工具名属于 `read`、`write`、`edit`、`apply_patch`、`diff_edit`、`glob`、`grep`、`match_paths`、`str_replace_editor`、`read_image` 等文件工具。
4. **派发子代理**：会话运行中，活跃工具名是 `subagent` 或 `subagent_fork`。黄色卡片，动效与工具调用一致。
5. **执行命令**：会话运行中，活跃的命令工具（`pwsh`、`bash`、`powershell`、`sh`、`zsh`、`fish`、`cmd`、`shell`、`exec`、`exec_command`、`execute_command`、`run_command`、`run_shell`、`terminal_send`）正在等待完成，即 `run_in_background !== true`；模型调用 `job_output` 读取或等待后台任务输出时也进入此态。深蓝色卡片，动效与工具调用一致。`run_in_background: true` 的命令只发起后台 job 就返回，Agent 没在等它，按通用工具处理；`terminal_open` / `terminal_read` / `terminal_list` 等也不属于执行命令态。
6. **工具调用**：会话运行中还有其它活跃工具（包括 `run_code` 已经派发子工具时）。
7. **PTC 源代码运行中**：会话运行中，活跃工具只有 `run_code`，尚未派发任何子工具调用。红色卡片，动效与工具调用完全一致；一旦子调用出现，仍按上面的优先级着色。
8. **模型输出中**：会话运行中但没有活跃工具（等待模型或流式输出）。
9. **未读的错误**：不在运行且无待处理互动，官方 `completionUnread === true && completionFailed === true`——执行过程中出错导致会话循环停止，而且用户还没看过会话内容。无色卡片，深红描边常亮；已读后消失。
10. **完成任务**：不在运行且无待处理互动，官方状态 `completionUnread === true` 且 `completionFailed !== true`——就是 DSH 侧边栏未读完成的小绿点。已读后、或小绿点消失时，本插件也不再显示完成描边。
11. **无装饰**：空白会话、已读完成、没有上述状态的会话。

正在运行的嵌套 `run_code` 子调用同样可见：`run_code` 为父调用，`read` 等子调用由 `tool/ptc-dispatch-start` / `tool/ptc-dispatch` 更新；多个活跃工具时 CUA 优先于文件，文件优先于子代理，子代理优先于命令，命令优先于普通工具。若活跃列表里只有 `run_code` 而没有其它工具，则显示红色 PTC 源代码态。

## 何时刷新

- `running`、`pendingInteraction` 与 `completionUnread` / `completionFailed` 都来自 DSH 官方的会话状态表（`useSessionStatus`）；因此“完成任务”始终与 DSH 的小绿点一致。
- 活跃工具来自本插件注册的 `dshSessionStatusActivity` 会话投影；它随会话列表 summary 一起下发，因此未打开的运行中会话也能看到正确的工具颜色。
- 新回合、工具结束、已读标记或会话归档变化时，行样式随即更新。

## 子代理列表

打开会话面板的「子智能体」section 时，每个子代理活动行也会按该子会话的实时状态显示同样的十态颜色、透明波纹和旋转/常亮描边。它读取官方的子会话 `running`、`pendingInteraction`、`completionUnread` / `completionFailed` 与本插件的 `dshSessionStatusActivity` 投影，所以子代理运行工具、等待批准或完成时都会实时变化；展开到子代理的嵌套层也适用。只有宿主原有的状态图标、文字、跳转、侧栏打开和停止按钮保持不变。

## 对会话列表的影响

插件只在官方 `sidebar.session.row.trailing` 插槽中放一个视觉隐藏、无布局尺寸的状态 marker（`aria-hidden`），并用 `:has()` 给宿主行加背景图、阴影或伪元素描边。细分状态本地化后通过 ref/effect 写入持久行元素的 `aria-description`，因此宿主在聚焦时隐藏 `.rowResting` 也不会丢掉读屏状态。它不更改标题、时间、状态点、菜单或点击行为。归档行不添加装饰。

## 原生悬浮窗

把鼠标停在有状态的会话行上，DSH 原有的 HoverCard 中会出现一个追加块：状态色的圆点、当前细分状态名称，以及一句描述。描述按以下顺序选取：

1. 当前活跃工具参数里的模型审查字段 `description`（如「检查设计文档」）。
2. 文件操作没有 description 时，回退到目标文件（如 `正在处理文件：docs/design.md`）。
3. 其他工具 / CUA 没有 description 时，回退到工具名（如 `正在调用工具：developer_console`）。
4. 都没有时，回退到 `state*Description` 默认文案（中英两套）。

没有状态时该块不显示。它挂在宿主 `sidebar.session.row.hover` slot，仍使用原来的悬浮窗、不会另开浮层。

悬浮窗保持打开期间，状态/活跃工具发生变化时，块里的名称和描述会实时重渲染（同一张卡片内更新），不需要关闭再打开。

## 主题

- 状态色由 `light-dark()` 提供亮/暗两套明亮高饱和色板（天蓝、翠绿、紫罗兰、亮洋红、橙、绿）；暗色阶更亮，内部为 80% accent 实色填充，叠加白色高光与单纯外发光。
- 亮色卡片底为高色度 `oklch` 浅色；所有背景层的 alpha 一起按 0.10 缩放：底色 10%、floor 2%、模型波峰 5%、文件 5/3%、工具 5%、审批径向峰值 ×0.10，因此整体非常通透。模型/文件/工具是横向的对称透明度波纹，审批是正圆径向 `sin()` 透明度涟漪，谷底为峰值的 18%。
- 暗色卡片内部是 **80% 不透明度的 accent 实色填充**，外加峰值压到 **18%** 的白色高光叠层（文件第二层 12%，保住正文对比度）。边缘只保留 5px/20px 外发光（模型/文件/审批/完成另有 1.5px 描边，CUA/工具保留旋转环），没有内发光、毛玻璃或 floor。没有固定色的线稿纹理。
