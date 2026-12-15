# dsh-session-status

在 DeepSeek Harness 的侧边栏会话列表中，按 Agent 当前状态给会话行加上不同的动态卡片与描边。

![original wave-card icon](icon.svg)

## 能力

- 按会话独立显示六种状态：模型输出中、文件操作、CUA、工具调用、等待审批/互动、完成任务。
- “完成任务”严格对齐 DSH 的未读小绿点：`completionUnread`，已读或失败后消失；不是全部历史成功会话常驻。
- 工具分类同时覆盖普通 `tool/call` 与面向 PTC `run_code` 的嵌套子调用。
- 只给非归档且有状态的会话行加动画；不使用全局浮层，也不替换宿主组件。
- 使用明亮高饱和的 `light-dark()` 色板；亮色卡片底整体为 35% 不透明度，并把 floor / 横向波纹 / 审批径向波的全部 alpha 一起乘 0.35（floor 6%、模型波峰 18%、工具 17%、文件 18/12%），而不只是底色一层。模型输出与工具调用以**容器宽为波长**无缝循环。
- 暗色主题的卡片底为**不透明**亮色；上层独立白色叠层的 alpha 波形把底色一路过渡到**纯白**（不再用 accent 的透明度做波形，卡底也不再透明）；另加内外边缘发光（向内为 `backdrop-filter` 毛玻璃）。无配置项，不发起模型请求。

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
- [六态动画预览](preview/index.html)（独立 HTML，浅/深色切换）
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
