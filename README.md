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

构建命令统一为 `pnpm build`，输出目录 `dist`。同一份产物可发到多个 host。

### 当前线上地址

| 目标 | 地址 | 状态 |
|---|---|---|
| 花生壳 Drop（国内） | https://gicp.fun/s/8wh4w2 或 https://8wh4w2.gicp.fun | 已上线，国内直连、微信可直接打开 |
| GitHub Pages | https://cnrevol.github.io/pension-ledger/ | 已上线，海外/备份 |

### 花生壳 Drop（国内主入口）

国内免备案、免费静态托管。**注意该 host 有三个坑**，`scripts/deploy-drop.mjs` 已全部处理：

1. 同一资源有两种地址：二级域名 `https://<code>.gicp.fun/`（资源即站点根）和共享域名路径 `https://gicp.fun/s/<code>/`。根路径资源只在第一种可用，所以构建把资源放在 `/s/<code>/` 前缀下——**两种地址就都能取到**。
2. 只支持根目录的 index，子目录 `/method/` 返回空响应 → 构建用 `build.format: 'file'`，页面输出为 `method.html`。
3. `file-hosting update` 只接受 `.zip`，且压缩包内文件名必须是正斜杠。

> 两种地址都实测可用。若换了资源（新的 resource id），记得同步 `scripts/deploy-drop.mjs` 里的 `BASE_PATH` 与 `RESOURCE_ID`，也可用 `DROP_BASE_PATH` / `DROP_RESOURCE_ID` 环境变量覆盖。

重新发布（改完代码后一条命令）：

```bash
pnpm deploy:drop
```

资源 ID 与域名可用环境变量覆盖：`DROP_RESOURCE_ID`、`DROP_SITE_URL`。

### GitHub Pages

由 `.github/workflows/deploy.yml` 自动发布，推送 `main` 后生效。仓库 Settings → Pages 需选择 "GitHub Actions"。

### 其他 host

| 目标 | 环境变量 |
|---|---|
| Cloudflare Pages | `PUBLIC_SITE_URL=https://你的域名`、`BASE_PATH=/` |
| EdgeOne Pages | `PUBLIC_SITE_URL=https://你的域名`、`BASE_PATH=/` |

EdgeOne Pages（腾讯云）功能最接近 GitHub Pages，支持 Git 推送自动部署、国内节点免费公测，但需要在腾讯云控制台绑定仓库，未纳入本仓库自动化。

## 二维码与域名

- 公众号二维码：`public/wechat-qr.jpg`（430×430，已替换）。更换时保持文件名，或同步修改 `src/components/CTA.tsx`。
- `PUBLIC_SITE_URL`：规范域名；分享链接与结果卡片二维码都读它。
- 页面底部 CTA 的二维码是公众号；结果卡片上的二维码是当前参数页面链接，两者用途不同。

## 免责声明

测算结果仅供参考，不构成投资、保险或法律建议。政策与数据以当地社保部门最新公布为准。
