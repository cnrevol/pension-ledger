# 养老账本 · Pension Ledger

养老金测算器：算清退休后每月领多少、到预期寿命累计领多少、多少岁把缴的钱领回来，以及"多活一年值多少钱"。

面向独立站、微信小程序等内容渠道，同一份静态产物部署到 GitHub Pages / Cloudflare Pages / 腾讯云 EdgeOne Pages。

## 状态

设计阶段。实现计划待定。

## 文档

- 需求：[req.md](req.md)
- 设计：[docs/superpowers/specs/2026-12-17-pension-calculator-design.md](docs/superpowers/specs/2026-12-17-pension-calculator-design.md)

## 计划技术栈

- Astro + React 岛 + TypeScript，静态输出
- 计算核心独立、零框架依赖，后续小程序复用
- 无后端、无账号、无支付

## 免责声明

测算结果仅供参考，不构成投资、保险或法律建议。政策与数据以当地社保部门最新公布为准。
