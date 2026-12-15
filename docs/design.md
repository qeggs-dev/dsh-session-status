# 动画设计

| 状态 | 视觉 | 实现 |
|---|---|---|
| 模型输出中 | 亮蓝透明度波纹从左到右循环；描边常亮 | **波长 = 100% 容器宽**：宽 200% 的背景图上用 50% 周期的 `repeating-linear-gradient`（透明 0→亮蓝 25→透明 50），`animation-direction: reverse` 让 `background-position` 从 100% 走到 0%，同样恰好位移一个容器宽，但波自左向右；尾波从右侧离场时下一波从左侧进入（传送门式无缝循环）。叠加 16% accent floor；亮色浅蓝底 35% 不透明度；常亮描边。 |
| 文件操作 | 翠绿透明度波纹双向来回震荡；描边常亮 | 两条宽 54% 的对称透明→翠绿→透明渐变带（一从左边、一从右边出发），都叠加 16% accent floor 抬高最低值；`background-position` 在 0%/100% 间缓入缓出、反复换向；`box-shadow` 常亮描边。 |
| CUA | 淡紫卡片；高亮沿卡片边缘旋转 | 均匀的淡紫底色；覆盖整行的圆角 conic-gradient 环，`@property --dss-orbit-angle` 驱动旋转，底环保留暗描边。 |
| 工具调用 | 亮洋红透明度波纹；高亮沿边缘旋转 | 与模型输出同一套「波长 = 100% 容器宽」的 50% 周期重复透明度波＋16% accent floor；无缝传送门式循环 + 与 CUA 同款的旋转边缘，节拍更快。 |
| 等待审批/互动 | 淡橙正圆径向透明度涟漪从中心向外；只保留左右边、向中间渐隐 | `radial-gradient(circle farthest-side at center, …)` 的 65 个 stop 以 `sin(var(--dss-ripple-phase) - k r)` 调制透明度，`@property --dss-ripple-phase` 让波峰向边缘传播；宽行 `farthest-side` 半径是半个容器宽，1.25 周期对应波长 `0.5W / 1.25 = 0.4W`（大于三分之一容器宽）；正圆超出行的部分由元素边缘裁切。左右线性渐变的 1.5px 实边在 26px 内淡到透明；无上下边或外阴影。 |
| 完成任务 | 无色卡片，淡绿描边常亮 | 不铺背景图；只保留 `box-shadow` 的 1.5px 浅绿内/外边与轻微光晕。 |

## 主题与光亮

- **亮色主题**：使用 `light-dark()` 亮色阶（天蓝、翠绿、紫罗兰、亮洋红、橙、绿）的 `oklch` 高色度浅色底，再把整张卡片背景叠层降到 **35% 不透明度**（`--dss-card-alpha: 35%`，经 `color-mix(in srgb, <tint> var(--dss-card-alpha), transparent)`），更通透。波形保持对称透明→色→透明，同时叠加 `--dss-floor: color-mix(accent 16%, transparent)` 的一层最低不透明度；审批径向 `sin()` 透明度谷底也从 0% 抬到 18%。
- **暗色主题**：卡片底为**不透明**的 `color-mix(in oklch, accent 32%, #101216)`，并设 `--dss-floor: transparent` 关闭透明 floor。波形**不再调制 accent 的透明度**，而是在不透明卡底上方叠一层白色图层——其 alpha 从 0→1→0，使颜色从**基础色渐变到纯白**再回到底色。模型/工具的白色峰值为 `#fff`；文件的两条叠层同样到 `#fff`；审批的径向 `sin()` 渐变通过 `--dss-ripple-paint: #fff` 与 `DARK_APPROVAL_RIPPLE` 在白底上达到纯白峰值。每行增加两层边缘光：行元素 `box-shadow` 向外的 5px/20px 光晕与向内的 16px 光晕；`::after` 覆盖整张卡片，以 `backdrop-filter: blur(6px) saturate(1.45)`、白色 1px 内缘高光与斜向白色渐变做“毛玻璃”式的向内膜。`::after` 在拖动排序时主动让位，避免覆盖宿主的 dropAfter 标记。

## 挂载方式

1. Host：`ctx.sessionProjections.register()` 注册 `dshSessionStatusActivity`。状态为纯 JSON：`{active: [{id, name}]}`，只有 `tool/call`、`tool/result`、`tool/ptc-dispatch-start`、`tool/ptc-dispatch` 与回合边界改变引用。运行、审批等待、未读完成都由官方会话状态表决定。
2. Client：`ctx.slots.inject('sidebar.session.row.trailing', ...)` 注册 marker。`useSessionStatus` 取即时运行态，`useSessions` 取 summary 投影。
3. 样式由插件 `ctx.effect` 注入一个 `<style>`；卸载时移除。旋转环用宿主行元素的 `::before`，拖动排序时（`dropBefore`/`dropAfter`）主动让出伪元素，不覆盖宿主的拖放标记。
4. 中间不绘制三角网格、扫光、正弦线或其它纹理：只保留由透明度渐变构成的波纹（审批为从中心扩散的透明涟漪），连同铺满到行边缘的底色（`background-clip/origin: border-box`）与描边。
5. `prefers-reduced-motion: reduce` 时停止所有动画（含 CUA/工具的 `::before` 旋转描边），保留静态可辨认的透明波纹、颜色与边缘。

## 可访问性

marker 是视觉隐藏、无布局尺寸的 1px `<span>`（`aria-hidden`）。细分状态按语言本地化后，经 ref/effect 写到持久会话行元素的 `aria-description`：它不在被宿主聚焦样式 `display:none` 的 `.rowResting` 里，因此 Tab 聚焦会话行时读屏仍能读到 Model is generating a response / 文件操作中等更细状态。marker 不触发焦点、不增加 Tab 停靠点；原宿主 aria 属性在卸载时恢复，原有状态点、文字与菜单语义保持。
