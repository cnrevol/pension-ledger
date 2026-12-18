# 项目状态交接（2026-12-18）

## 线上

| 入口 | 地址 |
|---|---|
| 国内主入口（花生壳 Drop） | https://8wh4w2.gicp.fun 和 https://gicp.fun/s/8wh4w2/ |
| GitHub Pages（海外/备份） | https://cnrevol.github.io/pension-ledger/ |

## 技术与命令

- Astro 7 + React 19 + TypeScript + Tailwind 4；Vitest；90 个测试。
- `build.format: 'file'`，输出 `index.html` / `method.html`，适配花生壳。
- `pnpm test`、`pnpm check`、`pnpm build`、`node scripts/check-static.mjs`。
- GitHub：push `main` 自动发布；`BASE_PATH=/pension-ledger/`。
- 花生壳：`pnpm deploy:drop`，`BASE_PATH=/s/8wh4w2/`，资源 ID 可用环境变量覆盖。

## 已实现

- 养老金测算：基础 + 个人账户、延迟退休、最低缴费年限、两条回收线、可继承余额。
- 主图：累计领取 / 个人累计缴费 / 月养老金双面板；动态年龄与纵轴；基准方案虚线。
- 缴费档次多选对比；方案库（最多 3 个，localStorage）；基准差值。
- 月度结果、构成条、公式弹窗、分享卡片、方法页（含计发月数/最低年限表）。
- 手机图下快捷调整；档案置顶、分类折叠；参保险种选中态为印章红。
- CTA 公众号二维码：`public/wechat-qr.jpg`（430×430）。
- 事件封装 `src/lib/analytics.ts` 目前是 no-op（无 provider）。

## 关键决策

- 无后端、无账号、不收集个人信息；计算全部在前端。
- 视觉：社保对账单；冷白纸、墨蓝、印章红、仿宋；图表配色 `#B5552F` / `#1F6F9E`（已校验）。
- 不拆独立月养老金卡片；不马上做命名方案库以外的账号体系。
- 数据版本：辽宁/上海/浙江 2026；浙江为推算值。

## 已知小问题 / 待办

- GitHub Actions 仍提示 Node 20 action 弃用警告（不影响部署）。
- 花生壳是共享动态域名，不适合做登录/OAuth/备案类能力。
- 统计、登录、次数控制、支付尚未实现；方案见本次对话。

## 文档

- 需求：`req.md`、`docs/req1.md`
- 设计：`docs/superpowers/specs/2026-12-17-pension-calculator-design.md`
- P0 计划：`docs/superpowers/plans/2026-12-17-pension-calculator-p0.md`
