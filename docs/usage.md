# 使用与状态规则

## 判定顺序

每个会话行独立求值，优先级从高到低：

1. **等待审批/互动**：`useSessionStatus` 的 `pendingInteraction` 非空。审批、提问题、计划审查都使用这一态。
2. **CUA**：会话运行中，任一活跃工具名匹配 `cua`、`cua_*`、`computer-use`、`mcp__cua_*`。
3. **文件操作**：会话运行中，任一活跃工具名属于 `read`、`write`、`edit`、`apply_patch`、`diff_edit`、`glob`、`grep`、`match_paths`、`str_replace_editor`、`read_image` 等文件工具。
4. **工具调用**：会话运行中还有其它活跃工具。
5. **模型输出中**：会话运行中但没有活跃工具（等待模型或流式输出）。
6. **完成任务**：不在运行，且最近一个 `turn/end` 的 reason 为 `completed`。`aborted`、`max-tokens`、`error` 等其它终局不算完成。
7. **无装饰**：空白会话、失败/中止后未再成功完成、无活动且未完成的会话。

正在运行的嵌套 `run_code` 子调用同样可见：`run_code` 为父调用，`read` 等子调用由 `tool/ptc-dispatch-start` / `tool/ptc-dispatch` 更新；多个活跃工具时 CUA 优先于文件，文件优先于普通工具。

## 何时刷新

- `running` 与 `pendingInteraction` 来自 DSH 官方的会话状态表（`useSessionStatus`）。
- 活跃工具与最近回合结果来自本插件注册的 `dshSessionStatusActivity` 会话投影；它随会话列表 summary 一起下发，因此关闭的会话也能看到正确的完成态。
- 新的回合会清除上一回合的完成态；回合结束或会话被归档后，行样式随即更新。

## 对会话列表的影响

插件只在官方 `sidebar.session.row.trailing` 插槽中放一个视觉隐藏、无布局尺寸的状态 marker（含本地化读屏文案），并用 `:has()` 给宿主行加背景图、阴影或伪元素描边。它不更改标题、时间、状态点、菜单或点击行为。归档行不添加装饰。

## 主题

- 模型输出使用 `--dsw-alias-state-business-primary`，文件操作与完成使用 `--dsw-alias-state-success-primary`，CUA 使用 `--dsw-alias-state-done-primary`，审批使用 `--dsw-alias-state-warn-primary`。
- 洋红由宿主的 error 与 done 状态色混合；波纹、底色与描边的淡色通过 `color-mix` 得到，亮/暗主题由宿主 token 自动适应。中间只有透明度渐变波纹，没有固定色的线稿纹理。
