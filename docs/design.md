# 动画设计

| 状态 | 视觉 | 实现 |
|---|---|---|
| 模型输出中 | 亮蓝透明度波纹从左到右循环；描边常亮 | **波长 = 100% 容器宽**：宽 200% 的背景图上用 50% 周期的 `repeating-linear-gradient`（透明 0→亮蓝 25→透明 50），`animation-direction: reverse` 让 `background-position` 从 100% 走到 0%，同样恰好位移一个容器宽，但波自左向右；尾波从右侧离场时下一波从左侧进入（传送门式无缝循环）。叠加 2% accent floor（全部亮色背景层按 0.10 缩放）；亮色浅蓝底 10% 不透明度；常亮描边。 |
| 文件操作 | 翠绿透明度波纹双向来回震荡；描边常亮 | 两条宽 54% 的对称透明→翠绿→透明渐变带（一从左边、一从右边出发），都叠加 2% accent floor 抬高最低值（波纹 alpha 5%/3%，亮色背景层统一按 0.10 缩放）；`background-position` 在 0%/100% 间缓入缓出、反复换向；`box-shadow` 常亮描边。 |
| CUA | 淡紫卡片；高亮沿卡片边缘旋转 | 均匀的淡紫底色；覆盖整行的圆角 conic-gradient 环，`@property --dss-orbit-angle` 驱动旋转，底环保留暗描边。 |
| 工具调用 | 亮洋红透明度波纹；高亮沿边缘旋转 | 与模型输出同一套「波长 = 100% 容器宽」的 50% 周期重复透明度波＋16% accent floor；无缝传送门式循环 + 与 CUA 同款的旋转边缘，节拍更快。 |
| 等待审批/互动 | 淡橙正圆径向透明度涟漪从中心向外；与其它状态一致的完整淡橙 1.5px 四边描边 | `radial-gradient(circle farthest-side at center, …)` 的 65 个 stop 以 `sin(var(--dss-ripple-phase) - k r)` 调制透明度，`@property --dss-ripple-phase` 让波峰向边缘传播；宽行 `farthest-side` 半径是半个容器宽，1.25 周期对应波长 `0.5W / 1.25 = 0.4W`。正圆超出行的部分由元素边缘裁切。描边由 `box-shadow` 的 1.5px `var(--dss-orange-line)` 环构成（与模型/文件/完成态的常亮描边同一做法），不再只有左右渐隐边。 |
| 完成任务 | 无色卡片，淡绿描边常亮 | 不铺背景图；只保留 `box-shadow` 的 1.5px 浅绿内/外边与轻微光晕。 |

## 主题与光亮

- **亮色主题**：使用 `light-dark()` 亮色阶（天蓝、翠绿、紫罗兰、亮洋红、橙、绿）的 `oklch` 高色度浅色底，并把**全部背景层的 alpha 一起按 0.10 缩放**：底色 10%、floor 2%、模型波峰 5%、文件波 5/3%、工具波 5%、审批径向 `sin()` 峰值 ×0.10。单改底色层变化不明显，整体缩放后才会明显更通透。此外每张亮色卡片最上方叠加 `--dss-light-bloom: rgba(255,255,255,.22)` 的静态白色层（以 inset box-shadow 绘制）：把亮度抬高，得到轻微过曝感；它不属于动画部分。
- **暗色主题**：恢复半透明卡底（模型/文件 20%、CUA 26%、工具 22%、审批 14% accent，外加 16% floor），卡底不再是实心不透明。上层白色叠层的 alpha 波把颜色向白色过渡，但把**白色峰值上限降到 18%**（模型/工具 .18、文件 .18/.12，审批径向峰值 .18）——再高会压到白色正文的对比度，目前峰值处各态约可保持 ≥5:1。每行增加两层边缘光：行元素 `box-shadow` 向外的 5px/20px 光晕与向内的 16px 光晕；`::after` 覆盖整张卡片，以 `backdrop-filter: blur(6px) saturate(1.45)`、白色 1px 内缘高光与斜向白色渐变做“毛玻璃”式的向内膜。`::after` 在拖动排序时主动让位，避免覆盖宿主的 dropAfter 标记。

## 挂载方式

1. Host：`ctx.sessionProjections.register()` 注册 `dshSessionStatusActivity`。状态为纯 JSON：`{active: [{id, name}]}`，只有 `tool/call`、`tool/result`、`tool/ptc-dispatch-start`、`tool/ptc-dispatch` 与回合边界改变引用。运行、审批等待、未读完成都由官方会话状态表决定。
2. Client：`ctx.slots.inject('sidebar.session.row.trailing', ...)` 注册 marker。`useSessionStatus` 取即时运行态，`useSessions` 取 summary 投影。
3. 样式由插件 `ctx.effect` 注入一个 `<style>`；卸载时移除。旋转环用宿主行元素的 `::before`，拖动排序时（`dropBefore`/`dropAfter`）主动让出伪元素，不覆盖宿主的拖放标记。
4. 中间不绘制三角网格、扫光、正弦线或其它纹理：只保留由透明度渐变构成的波纹（审批为从中心扩散的透明涟漪），连同铺满到行边缘的底色（`background-clip/origin: border-box`）与描边。
5. `prefers-reduced-motion: reduce` 时停止所有动画（含 CUA/工具的 `::before` 旋转描边），保留静态可辨认的透明波纹、颜色与边缘。

## 可访问性

marker 是视觉隐藏、无布局尺寸的 1px `<span>`（`aria-hidden`）。细分状态按语言本地化后，经 ref/effect 写到持久会话行元素的 `aria-description`：它不在被宿主聚焦样式 `display:none` 的 `.rowResting` 里，因此 Tab 聚焦会话行时读屏仍能读到 Model is generating a response / 文件操作中等更细状态。marker 不触发焦点、不增加 Tab 停靠点；原宿主 aria 属性在卸载时恢复，原有状态点、文字与菜单语义保持。
