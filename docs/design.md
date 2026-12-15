# 动画设计

| 状态 | 视觉 | 实现 |
|---|---|---|
| 模型输出中 | 淡蓝波浪从左到右循环；描边常亮 | 两层内联 SVG 正弦波，背景位置横向推进形成连续波浪；浅蓝底色；`box-shadow` 常亮描边。 |
| 文件操作 | 淡绿双向震荡波浪；描边常亮 | 两条内联 SVG 正弦波，背景位置在相反方向之间缓入缓出；`box-shadow` 常亮描边。 |
| CUA | 淡紫卡片；高亮沿卡片边缘旋转 | 紫色对角渐变底；覆盖整行的圆角 conic-gradient 环，`@property --dss-orbit-angle` 驱动旋转，底环保留暗描边。 |
| 工具调用 | 淡洋红卡片波浪；高亮沿边缘旋转 | 洋红正弦波横向流动 + 与 CUA 同款的旋转边缘，节拍更快。 |
| 等待审批/互动 | 淡橙卡片涟漪从中心扩散；只保留左右边、向中间渐隐 | 中心椭圆径向渐变背景尺寸从 0 扩展；左右线性渐变的 1.5px 实边在 26px 内淡到透明；没有上下边或外阴影。 |
| 完成任务 | 无色卡片，淡绿描边常亮 | 不铺背景图；只保留 `box-shadow` 的 1.5px 浅绿内/外边与轻微光晕。 |

## 挂载方式

1. Host：`ctx.sessionProjections.register()` 注册 `dshSessionStatusActivity`。状态为纯 JSON：`{active: [{id, name}], outcome}`，只有 `tool/call`、`tool/result`、`tool/ptc-dispatch-start`、`tool/ptc-dispatch`、`turn/start`、`turn/end` 改变引用。
2. Client：`ctx.slots.inject('sidebar.session.row.trailing', ...)` 注册 marker。`useSessionStatus` 取即时运行态，`useSessions` 取 summary 投影。
3. 样式由插件 `ctx.effect` 注入一个 `<style>`；卸载时移除。旋转环用宿主行元素的 `::before`，拖动排序时（`dropBefore`/`dropAfter`）主动让出伪元素，不覆盖宿主的拖放标记。
4. 不绘制三角网格、扫光或其它点阵纹理：中间只保留波浪（审批为涟漪），连同状态配色与描边。
5. `prefers-reduced-motion: reduce` 时停止所有动画，并保留可静态辨认的波浪、颜色、边缘与涟漪。

## 可访问性

装饰 marker 是 `aria-hidden`，不触发焦点、不增加 Tab 停靠点；原有状态点、文字与菜单的无障碍语义保持不变。
