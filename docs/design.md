# 动画设计

| 状态 | 视觉 | 实现 |
|---|---|---|
| 模型输出中 | 亮蓝透明度波纹从左到右循环；描边常亮 | **波长 = 100% 容器宽**：宽 200% 的背景图上用 50% 周期的 `repeating-linear-gradient`（透明 0→亮蓝 25→透明 50），`animation-direction: reverse` 让 `background-position` 从 100% 走到 0%，同样恰好位移一个容器宽，但波自左向右；尾波从右侧离场时下一波从左侧进入（传送门式无缝循环）。叠加 2% accent floor（全部亮色背景层按 0.10 缩放）；亮色浅蓝底 10% 不透明度；常亮描边。 |
| 文件操作 | 翠绿透明度波纹双向来回震荡；描边常亮 | 两条宽 54% 的对称透明→翠绿→透明渐变带（一从左边、一从右边出发），都叠加 2% accent floor 抬高最低值（波纹 alpha 5%/3%，亮色背景层统一按 0.10 缩放）；`background-position` 在 0%/100% 间缓入缓出、反复换向；`box-shadow` 常亮描边。 |
| CUA | 淡紫卡片；高亮沿卡片边缘旋转 | 均匀的淡紫底色；覆盖整行的圆角 conic-gradient 环，`@property --dss-orbit-angle` 驱动旋转，底环保留暗描边。 |
| 工具调用 | 亮洋红透明度波纹；高亮沿边缘旋转 | 与模型输出同一套「波长 = 100% 容器宽」的 50% 周期重复透明度波＋2% accent floor（亮色）；无缝传送门式循环 + 与 CUA 同款的旋转边缘，节拍更快。 |
| PTC 源代码运行中 | 红色透明度波纹；高亮沿边缘旋转，其余动效与工具调用一致 | 仅当活跃工具列表全是 `run_code`（没有派生的文件/CUA/其它工具调用）时进入。复用工具调用的 200% 重复透明度波（1.9s 循环）与旋转环（2.8s），accent 换为红色 `light-dark(#ff3b30,#ff6b6b)`。存在子工具时仍按 CUA > 文件 > 子代理 > 命令 > 其它工具着色。 |
| 派发子代理 | 黄色透明度波纹；高亮沿边缘旋转，其余动效与工具调用一致 | 当活跃工具有 `subagent` 或 `subagent_fork` 时进入，优先于通用工具与 PTC 源态。复用工具调用的同套 200% 重复透明度波（1.9s 循环）与 2.8s 旋转环，accent 换为黄色 `light-dark(#eab308,#facc15)`。 |
| 执行命令 | 深蓝色透明度波纹；高亮沿边缘旋转，其余动效与工具调用一致 | 只有活跃的命令工具**当前正在等待完成**（`pwsh` / `bash` / `powershell` / `sh` / `zsh` / `fish` / `cmd` / `shell` / `exec` / `exec_command` / `execute_command` / `run_command` / `run_shell` / `terminal_send`，且 `run_in_background !== true`）时进入；模型调用 `job_output` 读取或等待后台任务时也进入。`job_output` 的 description 与其他工具一样优先显示为描述。`run_in_background: true` 的命令返回 job id 后 Agent 不再等待它，按通用工具（洋红）处理；`terminal_open/read/list` 等非执行操作也不计入。复用工具调用的同套波纹与 2.8s 旋转环，accent 换为深蓝 `light-dark(#1d4ed8,#2563eb)`。 |
| 等待审批/互动 | 淡橙正圆径向透明度涟漪从中心向外；与其它状态一致的完整淡橙 1.5px 四边描边 | `radial-gradient(circle farthest-side at center, …)` 的 65 个 stop 以 `sin(var(--dss-ripple-phase) - k r)` 调制透明度，`@property --dss-ripple-phase` 让波峰向边缘传播；宽行 `farthest-side` 半径是半个容器宽，1.25 周期对应波长 `0.5W / 1.25 = 0.4W`。正圆超出行的部分由元素边缘裁切。描边由 `box-shadow` 的 1.5px `var(--dss-orange-line)` 环构成（与模型/文件/完成态的常亮描边同一做法），不再只有左右渐隐边。 |
| 未读的错误 | 无色卡片，深红描边常亮 | 不在运行且无待处理互动时，官方 `completionUnread === true && completionFailed === true`（执行出错导致会话循环停止、用户尚未读）进入。背景为 none，只留 1.5px 深红描边与轻微光晕，accent 为 `light-dark(#b91c1c,#dc2626)`。已读后消失。 |
| 完成任务 | 无色卡片，淡绿描边常亮 | 不铺背景图；只保留 `box-shadow` 的 1.5px 浅绿内/外边与轻微光晕。 |

## 主题与光亮

- **亮色主题**：使用 `light-dark()` 亮色阶（天蓝、翠绿、紫罗兰、亮洋红、橙、绿）的 `oklch` 高色度浅色底，并把**全部背景层的 alpha 一起按 0.10 缩放**：底色 10%、floor 2%、模型波峰 5%、文件波 5/3%、工具波 5%、审批径向 `sin()` 峰值 ×0.10。单改底色层变化不明显，整体缩放后才会明显更通透。此外每张亮色卡片最上方叠加 `--dss-light-bloom: rgba(255,255,255,.22)` 的静态白色层（以 inset box-shadow 绘制）：把亮度抬高，得到轻微过曝感；它不属于动画部分。
- **暗色主题**：内部统一改为 **80% 不透明度的 accent 实色填充**（`color-mix(in srgb, accent 80%, transparent)`；floor 为 transparent），上层保留白色叠层的 alpha 波，峰值 18%（模型/工具 .18、文件 .18/.12，审批径向峰值 .18）。暗色行文字不额外加阴影。边缘**只保留外发光**：`box-shadow` 的 5px/20px 外光晕，外加模型/文件/审批/完成的 1.5px 描边与 CUA/工具的旋转环；**已去掉向内 16px 光晕、白色内缘高光和 `backdrop-filter` 毛玻璃 `::after`**。拖动排序时仍让位伪元素。

## 挂载方式

1. Host：`ctx.sessionProjections.register()` 注册 `dshSessionStatusActivity`。状态为纯 JSON：`{active: [{id, name, description?, target?, background?}]}`，只有 `tool/call`、`tool/result`、`tool/ptc-dispatch-start`、`tool/ptc-dispatch` 与回合边界改变引用。运行、审批等待、未读完成都由官方会话状态表决定。
2. Client：`ctx.slots.inject('sidebar.session.row.trailing', ...)` 注册 marker；同一包还把 `StatusHover` 注册到宿主 `sidebar.session.row.hover` 插槽，在 DSH 原生 HoverCard 的 `hoverContent` 中加入“状态类型名称 + 模型编写的描述”块。`StatusHover` 与 marker 一样调用 `useSessionStatus` / `useSessions` 的实时 selector，因此 hover 卡片保持打开时，状态或活跃工具一变就会重渲染，不需要等下一次打开。没有状态时它返回 `null`，原悬浮窗保持不变。
3. 样式由插件 `ctx.effect` 注入一个 `<style>`；卸载时移除。旋转环用宿主行元素的 `::before`，拖动排序时（`dropBefore`/`dropAfter`）主动让出伪元素，不覆盖宿主的拖放标记。

## 子代理活动列表

- 宿主 Session panel 的「子智能体」section 把每个子会话画成 `[data-session-panel-activities="subagents"] [data-activity-row="<childSessionId>"]`。插件不替换宿主组件，而是用 `ctx.sessions.list` 与 `ctx.uiSession.sessionStatus` 两个已注入的 store：订阅变化并读取 `deriveSessionState`，把相同状态写到该活动行自己的 `data-dsh-session-anim` 上；`MutationObserver` 负责展开列表、切换会话后新出现的行。
- 所有状态块的选择器都以 `:is(...)` 同时匹配侧栏行（`:has(marker)`）和子代理活动行（行自身的 marker）；CUA/工具/子代理/命令/PTC 的旋转描边选择器也同时作用于子代理列表。其余状态样式保持完全同一套。
- 只给 `data-activity-row` 加背景/描边；宿主自己的状态图标、标题、时间、跳转、侧栏打开、停止按钮与语义不变。插件卸载时取消两个订阅、断开 observer 并移除它写过的状态属性。
4. 中间不绘制三角网格、扫光、正弦线或其它纹理：只保留由透明度渐变构成的波纹（审批为从中心扩散的透明涟漪），连同铺满到行边缘的底色（`background-clip/origin: border-box`）与描边。
5. `prefers-reduced-motion: reduce` 时停止所有动画（含 CUA/工具的 `::before` 旋转描边），保留静态可辨认的透明波纹、颜色与边缘。

## 原生悬浮窗

- 只在宿主本来就会挂载的 `sidebar.session.row.hover` slot 内追加内容，不新建浮层、不替换宿主的 HoverCard；宿主关闭 hover 时该 slot 自然卸载。
- 内容：带状态 accent 色的小圆点、状态类型名称（如「正在调用工具」）和一句描述文案。
- 描述优先级：① 当前状态对应的最新活跃工具的 `arguments.description`（模型调用工具时写下的审查字段；原生 `tool/call` 的 JSON 字符串与 PTC `tool/ptc-dispatch-start` 的对象参数都会解析）→ ② 文件操作取目标文件（`file_path` / `path` / `paths` 首项，或 `apply_patch` input 的 `*** … File:` 行），显示「正在处理文件：…」→ ③ 其他工具及 CUA 取工具名，显示「正在调用工具：…」→ ④ 最后才回退到 `state*Description` 默认中英文案。
- 投影只保留活跃工具的 id / name 及清洗后的 description / target（分别截断到 280 / 240 字符）和 `run_in_background: true` 的布尔标记 `background`，不保留完整 arguments；Activity `stateVersion` 为 4。
- 该块使用宿主 hover card 的暗色表面文字 token：`--dsw-alias-hovercard-label-primary` / `secondary`；用 `aria-live="polite"` 帮助读屏感知变化。
- 实时更新：`StatusHover` 每次 render 都订阅和行 marker 相同的两个 root hooks。状态从工具调用变为模型输出时，同一张打开着的卡片会直接换字，不会保留旧快照。

## 可访问性

marker 是视觉隐藏、无布局尺寸的 1px `<span>`（`aria-hidden`）。细分状态按语言本地化后，经 ref/effect 写到持久会话行元素的 `aria-description`：它不在被宿主聚焦样式 `display:none` 的 `.rowResting` 里，因此 Tab 聚焦会话行时读屏仍能读到 Model is generating a response / 文件操作中等更细状态。marker 不触发焦点、不增加 Tab 停靠点；原宿主 aria 属性在卸载时恢复，原有状态点、文字与菜单语义保持。
