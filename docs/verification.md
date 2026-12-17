# 验证清单

## 自动检查

```sh
npm test
node --check index.js
node --check client.js
```

- 活动投影：无关事件同引用、并发工具配对、嵌套 `run_code` 子调用、回合结束清空、schema 校验、从 native/PTC arguments 提取 description 与文件 target 且不保留其余参数。
- 状态推导：十态优先级、文件/CUA/子代理/命令/通用工具分类、仅 `run_code` 时进入红色 `ptc` 态、存在子工具时的优先级、`run_in_background` 命令与终端非执行操作不进 command 态、`job_output` 活跃时进入 command 态、`completionUnread` 小绿点、`completionFailed` 的深红未读错误态、已读后不显示完成。
- 客户端：通过 `node:vm` 加载 `client.js`，断言两个 slot 注册、marker 属性、`StatusHover` 的状态名称/描述与重复选择器读取、`apply` 注入样式与卸载移除。
- 子代理列表：验证 `[data-session-panel-activities="subagents"] [data-activity-row]` 的 state 属性同步、状态变化后的更新、订阅清理、以及同一套 `:is()` 状态/旋转选择器；真实会话面板中确认子代理行获得 `model` 态动画并在完成后转 `complete` 态。
- 悬浮窗：验证 `sidebar.session.row.hover` 中出现名称与描述；按 model description → 文件路径 → 工具名 → 默认文案的优先级取描述；保持同一张卡片打开，在 tool → model 状态切换时重新读取内容（`window` trace）。

## 真机检查

1. 安装后刷新，侧边栏非归档且非空白会话出现装饰行；空白/归档行不变。打开会话面板的「子智能体」section：子代理活动行也出现该子会话当前状态的颜色、波纹/描边，原有状态图标和操作不变。
2. 当前会话输出中显示淡蓝透明度渐变波纹（不是波浪线条）；文件工具运行时显示淡绿双向透明波纹；嵌套 CUA 显示紫色旋转描边；其他工具显示洋红透明波纹+旋转描边；`subagent`/`subagent_fork` 显示黄色同款波纹+旋转描边；前台等待完成的 `pwsh`/`bash`/`terminal_send` 显示深蓝同款波纹+旋转描边；`run_in_background: true` 时不显示蓝色，短暂回退为通用工具/其它状态；模型调用 `job_output` 时切换为深蓝执行命令态。
3. 只运行 PTC 的 `run_code` 源代码且没有子工具调用时，显示红色卡片，波纹与旋转边缘的节奏和工具调用一致；子工具出现后立即切回对应的 CUA / 文件 / 工具颜色。
4. 有 `pendingInteraction` 时橙色正圆径向 `sin()` 透明度涟漪从中心向外传播（圆被行边缘裁切），并有与其它状态相同的完整四边淡橙描边。
5. 会话出现 DSH 未读完成小绿点时，显示无色卡片和淡绿描边；若官方 `completionFailed` 为真（出错停止且未读），显示无色卡片与深红描边；已读后或状态消失后描边消失。前台 `pwsh` 运行期间显示深蓝；`run_in_background: true` 启动后返回 job id，不应持续显示蓝色（Agent 并未等待该任务）；随后模型调用 `job_output` 时重新进入深蓝执行命令态。
6. 浅色与暗色各检查一次：亮色所有背景层 alpha 一起按 0.10 缩放，并叠加 22% 静态白色层形成轻微过曝（底色 10%、floor 2%、波纹/径向峰值同步缩放）；暗色内部为 80% accent 实色填充，白色叠层峰值上限 18%（文件第二层 12%），边缘只保留外发光（无内发光/毛玻璃）；`prefers-reduced-motion` 下 CUA/工具旋转也停止，仍能静态分辨状态。
7. 悬停会话行打开 DSH 原生悬浮窗：能看到状态类型名称和模型审查 description；无 description 时依次显示文件路径、工具名、默认描述；在卡片保持打开时状态改变，内容实时更新。
8. 聚焦会话行时 `aria-description` 仍存在（不因 `.rowResting` 隐藏而消失）。
9. 插件卸载后所有 marker 与样式消失，原宿主行无残留。

也可以直接打开仓库的 `preview/index.html`：它从 `client.js` 的实际 CSS 生成，十个示例行同时播放十态动画，并可切换浅/深色。

在安装后的实际页面中确认的观察记录：见项目提交说明/对话记录；此处不写本机绝对路径。
