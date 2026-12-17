# 养老账本 · Pension Ledger

养老金测算器：算清退休后每月领多少、到预期寿命累计领多少、多少岁把缴的钱领回来，以及"多活一年值多少钱"。

面向独立站、微信小程序等内容渠道，同一份静态产物部署到 GitHub Pages / Cloudflare Pages / 腾讯云 EdgeOne Pages。

## 状态

P0 实现中：计算核心、网页界面、分享卡片、方法页已完成；小程序与省份长尾页在后续阶段。

## 文档

- 需求：[req.md](req.md)
- 设计：[docs/superpowers/specs/2026-12-17-pension-calculator-design.md](docs/superpowers/specs/2026-12-17-pension-calculator-design.md)
- P0 计划：[docs/superpowers/plans/2026-12-17-pension-calculator-p0.md](docs/superpowers/plans/2026-12-17-pension-calculator-p0.md)

## 开发

```bash
pnpm install
pnpm dev
pnpm test
pnpm coverage
pnpm build
```

## 部署

构建命令统一为 `pnpm build`，输出目录 `dist`。三个 host 共用同一份产物：

| 目标 | 构建命令 | 环境变量 |
|---|---|---|
| GitHub Pages | `pnpm build` | `PUBLIC_SITE_URL=https://cnrevol.github.io`、`BASE_PATH=/pension-ledger` |
| Cloudflare Pages | `pnpm build` | `PUBLIC_SITE_URL=https://你的域名`、`BASE_PATH=/` |
| EdgeOne Pages | `pnpm build` | `PUBLIC_SITE_URL=https://你的域名`、`BASE_PATH=/` |

GitHub Pages 由 `.github/workflows/deploy.yml` 自动发布。推送 `main` 后，在仓库 Settings → Pages 选择 "GitHub Actions"。

国内访问建议以 EdgeOne Pages 为主入口；GitHub Pages 与 Cloudflare Pages 作为海外与备份。

## 上线前需要替换

- `public/qr-placeholder.svg`：换成公众号/企微二维码。
- `PUBLIC_SITE_URL`：换成规范域名；二维码与分享链接都读它。

## 免责声明

测算结果仅供参考，不构成投资、保险或法律建议。政策与数据以当地社保部门最新公布为准。
