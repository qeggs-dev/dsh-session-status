# 边界与限制

- 动画出现在**侧边栏会话列表行**和会话面板的**「子智能体」活动列表行**（仅 `data-session-panel-activities="subagents"` 中的 `[data-activity-row]`）；不改变聊天正文、标题栏、文档标签页、右侧栏或其它活动 section。
- 模板是纯 CSS 背景图与伪元素，使用 `:has()`、`@property`、`color-mix()` 和 CSS `sin()`；需要较新的 Chromium/Electron，不兼容缺少这些能力的旧浏览器。
- “模型输出中”由 `running === true` 且无活跃工具推断；若宿主处于排队、重试等没有工具的运行间隔，也会保持蓝色透明渐变波纹。
- 等待态把审批、提问、计划审查都归到淡橙涟漪（它们都是等待人处理）。如果只需要审批，可在客户端判定里区分 `pendingInteraction.kind`。
- 文件与 CUA 的分类基于当前 DSH 的工具名，并支持 `fs_*`/`file_*`、`mcp__cua*` 等前缀。第三方插件若使用完全不同的工具命名，会被当作普通“工具调用”。
- 完成任务直接对齐 DSH 的小绿点：读取 `completionUnread === true` 且 `completionFailed !== true`；已读后消失，不会常驻在所有历史成功会话上。失败态不绘制绿色完成描边；若 `completionFailed === true` 且未读，改显示深红「未读的错误」描边。
- 本插件没有配置、没有模型工具、没有网络请求，也不写任何磁盘状态。
- Host 只注册活跃工具投影 `dshSessionStatusActivity`，不记录回合结果；只保留活跃工具 id/name 及从参数清洗出的 `description`、`target`，不保存逐 token 或完整工具参数。
- 仅支持 DSH 0.3 系列的 `engines.dsh` 范围；旧版缺失 `useSessionStatus` / summary projection / slots 任一能力时未做兼容。
