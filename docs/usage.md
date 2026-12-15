# 使用与状态规则

## 判定顺序

每个会话行独立求值，优先级从高到低：

1. **等待审批/互动**：`useSessionStatus` 的 `pendingInteraction` 非空。审批、提问题、计划审查都使用这一态。
2. **CUA**：会话运行中，任一活跃工具名匹配 `cua`、`cua_*`、`computer-use`、`mcp__cua_*`。
3. **文件操作**：会话运行中，任一活跃工具名属于 `read`、`write`、`edit`、`apply_patch`、`diff_edit`、`glob`、`grep`、`match_paths`、`str_replace_editor`、`read_image` 等文件工具。
4. **工具调用**：会话运行中还有其它活跃工具。
5. **模型输出中**：会话运行中但没有活跃工具（等待模型或流式输出）。
6. **完成任务**：不在运行且无待处理互动，官方状态 `completionUnread === true` 且 `completionFailed !== true`——就是 DSH 侧边栏未读完成的小绿点。已读后、或小绿点消失时，本插件也不再显示完成描边。
7. **无装饰**：空白会话、已读完成、失败或没有上述状态的会话。

正在运行的嵌套 `run_code` 子调用同样可见：`run_code` 为父调用，`read` 等子调用由 `tool/ptc-dispatch-start` / `tool/ptc-dispatch` 更新；多个活跃工具时 CUA 优先于文件，文件优先于普通工具。

## 何时刷新

- `running`、`pendingInteraction` 与 `completionUnread` / `completionFailed` 都来自 DSH 官方的会话状态表（`useSessionStatus`）；因此“完成任务”始终与 DSH 的小绿点一致。
- 活跃工具来自本插件注册的 `dshSessionStatusActivity` 会话投影；它随会话列表 summary 一起下发，因此未打开的运行中会话也能看到正确的工具颜色。
- 新回合、工具结束、已读标记或会话归档变化时，行样式随即更新。

## 对会话列表的影响

插件只在官方 `sidebar.session.row.trailing` 插槽中放一个视觉隐藏、无布局尺寸的状态 marker（`aria-hidden`），并用 `:has()` 给宿主行加背景图、阴影或伪元素描边。细分状态本地化后通过 ref/effect 写入持久行元素的 `aria-description`，因此宿主在聚焦时隐藏 `.rowResting` 也不会丢掉读屏状态。它不更改标题、时间、状态点、菜单或点击行为。归档行不添加装饰。

## 主题

- 状态色由 `light-dark()` 提供亮/暗两套明亮高饱和色板（天蓝、翠绿、紫罗兰、亮洋红、橙、绿）；暗色阶更亮，并叠加内外边缘发光与 `backdrop-filter` 毛玻璃。
- 亮色卡片底为高色度 `oklch` 浅色；所有背景层的 alpha 一起乘 0.35：底色 35%、floor 6%、模型波峰 18%、文件 18/12%、工具 17%、审批径向峰值 ×0.35，因此整体明显更通透。模型/文件/工具是横向的对称透明度波纹，审批是正圆径向 `sin()` 透明度涟漪，谷底为峰值的 18%。
- 暗色卡片底是**不透明**的亮色（`oklch` 混 32% accent，floor 为 transparent）；上层白色叠层的 alpha 波形使颜色**从基础色过渡到纯白**（模型/文件/工具以及审批径向波都适用），不再用 accent 自身的透明度形成波形；没有固定色的线稿纹理。
