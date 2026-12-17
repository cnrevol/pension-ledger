# 养老金测算器 P0 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 上线一个可分享的静态养老金测算器：算月领、累计、两条缴费回收线，生成竖版卡片，部署到 EdgeOne / Cloudflare / GitHub Pages。

**Architecture:** Astro 静态页 + React 岛；`src/core` 是纯 TypeScript 计算模块，零 DOM、零框架、不读系统时间；三地数据集中在 `src/data/regions`；无后端。

**Tech Stack:** Astro、React、TypeScript（strict）、Tailwind CSS、Vitest、pnpm。

**Spec:** `docs/superpowers/specs/2026-12-17-pension-calculator-design.md`

## Global Constraints

- Node ≥ 20（当前 26.7.0），pnpm 11。
- TypeScript strict；`src/core` 公开接口不允许 `any`。
- `src/core` 不 import React、Astro、DOM，不调用 `Date.now()`；当前日期由 `CalcInput.today` 注入。
- 核心测试覆盖率 ≥ 90%；spec §6.7 的两个基准用例必须通过，金额 ±2 元。
- 所有金额单位：元；展示统一用 `zh-CN` 数字格式。
- 不引入图表库；曲线用 SVG 自绘。
- 不收集个人信息；URL 只放测算参数。
- UI 文案用"缴费回收年龄"，不用"回本/赚了"；免责声明固定可见。
- 数据版本与来源必须在页面可见。

## Review Focus

实现时最容易咬人的六类输入，测试分别钉在对应任务里：

1. **延迟退休边界**：1964-12 / 1965-01、1976-08 / 1976-09、1970-01、1981-09、1975-01、1984-12——差一个月就是错的。→ Task 3
2. **到 70 岁仍不满足最低缴费年限**：不能输出养老金数字，必须显示"无法按月领取"。→ Task 6
3. **预期寿命 ≤ 退休年龄**：累计领取为 0，可继承余额仍为账户余额，不能出现负数或 NaN。→ Task 5
4. **自定义月缴超出基数上下限**：夹取到边界并给 `ratio-clamped` 警告，不能静默算出一个不存在的档位。→ Task 4
5. **分享链接被截断或参数非法**：回退默认值并提示一次，不能白屏。→ Task 8
6. **上海没有 70%/90% 档**：UI 必须按 `region.tiers` 渲染，不能写死档位列表；企业职工的 `pooledAge`/`totalAge` 为 `null`，UI 不显示这两条线。→ Task 7 / 9 / 10

---

## 文件结构

```
src/
├─ core/
│  ├─ types.ts            # 所有共享类型
│  ├─ annuity.ts          # 计发月数表
│  ├─ retirement.ts       # 延迟退休、弹性区间、最低年限、日期
│  ├─ contribution.ts     # 基数、指数、缴费累计、账户投影
│  ├─ pension.ts          # 基础/个人账户/累计/回收/继承/曲线
│  ├─ calc.ts             # 编排 + 补足/延缴场景
│  └─ __tests__/
├─ data/
│  ├─ regions/{ln,sh,zj,custom,index}.ts
│  └─ copy.ts             # 文案、FAQ、免责声明
├─ lib/
│  ├─ defaults.ts
│  ├─ urlState.ts
│  ├─ format.ts
│  └─ analytics.ts
├─ components/
│  ├─ Calculator.tsx
│  ├─ InputPanel.tsx
│  ├─ ResultPanel.tsx
│  ├─ PayoutChart.tsx
│  ├─ ShareCard.tsx
│  └─ CTA.tsx
├─ layouts/BaseLayout.astro
├─ pages/{index,method}.astro
├─ styles/global.css
└─ test/setup.ts
```

---

### Task 1: 脚手架

**Files:**
- Create: `package.json`、`astro.config.mjs`、`tsconfig.json`、`src/env.d.ts`、`src/styles/global.css`、`src/pages/index.astro`、`vitest.config.ts`、`src/test/setup.ts`

**Interfaces:**
- Produces: `pnpm build` 可产出 `dist/`；`pnpm test` 可运行 Vitest；`@` 别名指向 `src/`。

- [ ] **Step 1: 初始化依赖**

```bash
pnpm init
pnpm add astro @astrojs/react react react-dom qrcode
pnpm add -D typescript @types/react @types/react-dom @types/qrcode tailwindcss @tailwindcss/vite vitest @vitest/coverage-v8 jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event @vitejs/plugin-react @astrojs/check
```

把 `package.json` 的头部与 scripts 改成：

```json
{
  "name": "pension-ledger",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "packageManager": "pnpm@11.22.0",
  "scripts": {
    "dev": "astro dev",
    "build": "astro build",
    "preview": "astro preview",
    "test": "vitest run",
    "coverage": "vitest run --coverage",
    "check": "astro check"
  }
}
```

- [ ] **Step 2: 写配置**

`astro.config.mjs`：

```js
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: process.env.PUBLIC_SITE_URL || 'https://example.com',
  base: process.env.BASE_PATH || '/',
  integrations: [react()],
  vite: { plugins: [tailwindcss()] },
});
```

`tsconfig.json` 继承 `astro/tsconfigs/strict`，并加 `"baseUrl": "."`、`"paths": { "@/*": ["src/*"] }`。

`src/env.d.ts` 写 `/// <reference types="astro/client" />`。

`src/styles/global.css`：

```css
@import "tailwindcss";

@theme {
  --color-paper: #faf8f2;
  --color-ink: #1c1b18;
  --color-vermilion: #c8452f;
  --font-sans: "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif;
  --font-serif: "Songti SC", "SimSun", "Noto Serif SC", serif;
}
```

`vitest.config.ts` 用 `@vitejs/plugin-react`，`resolve.alias['@'] = ./src`，`test.environment = 'node'`，`setupFiles = ['./src/test/setup.ts']`，覆盖率只统计 `src/core/**/*.ts`，阈值 lines/functions 90、branches 85。

`src/test/setup.ts` 写 `import '@testing-library/jest-dom/vitest';`。

- [ ] **Step 3: 最小页面**

`src/pages/index.astro` 引入 `../styles/global.css`，输出 `<h1>养老账本</h1>`。

- [ ] **Step 4: 验证构建**

Run: `pnpm build`
Expected: 输出 `Complete!`，`dist/index.html` 存在。

- [ ] **Step 5: 提交**

```bash
git add package.json pnpm-lock.yaml astro.config.mjs tsconfig.json src/env.d.ts src/styles/global.css src/pages/index.astro vitest.config.ts src/test/setup.ts
git commit -m "chore: scaffold astro react tailwind and vitest"
```

---

### Task 2: 核心类型与计发月数

**Files:**
- Create: `src/core/types.ts`、`src/core/annuity.ts`
- Test: `src/core/__tests__/annuity.test.ts`

**Interfaces:**
- Produces: `Identity`、`Sex`、`RegionId`、`WarningCode`、`Assumptions`、`CalcInput`、`RegionPolicy`、`ContributionResult`、`PensionResult`、`CalcResult`；`getAnnuityMonths(age: number): number`。
- `ContributionResult` 字段：`effectiveRatio`、`ratioClamped`、`averageIndex`、`futureMonths`、`totalMonths`、`accountAtRetirement`、`accountContribTotal`、`pooledContribTotal`、`personalCashTotal`、`totalContribTotal`，全部为 `number` / `boolean`。
- `PensionResult` 字段：`basicMonthly`、`accountMonthly`、`totalMonthly`、`cumulativeToLife`、`monthlyAtLife`、`valuePerExtraYear`、`accountExhaustAge`、`pooledBreakEvenAge: number | null`、`totalBreakEvenAge: number | null`、`inheritanceAtLife`、`series: Array<{ age: number; cumulative: number }>`。
- `CalcResult` 字段：`region: { id, name, dataVersion }`、`retirement: { age, date, legalAge, overridden }`、`monthly: { basic, account, total }`、`contributions: { account, pooled, total, personalCash }`、`cumulative: { toLife, monthlyAtLife, valuePerExtraYear }`、`breakEven: { accountExhaustAge, pooledAge: number | null, totalAge: number | null }`、`inheritance: { atLife, note }`、`qualification: { minimumYears, meets, earliestQualifying?: { age, date, monthly, totalContrib }, impossible? }`、`fundedYears: { past, future, total }`、`warnings: WarningCode[]`、`meta: { assumptions, computedAt }`、`series: Array<{ age: number; cumulative: number }>`。

- [ ] **Step 1: 写失败测试**

```ts
// src/core/__tests__/annuity.test.ts
import { describe, expect, it } from 'vitest';
import { getAnnuityMonths } from '../annuity';

describe('getAnnuityMonths', () => {
  it('returns table values for exact ages', () => {
    expect(getAnnuityMonths(50)).toBe(195);
    expect(getAnnuityMonths(60)).toBe(139);
    expect(getAnnuityMonths(63)).toBe(117);
    expect(getAnnuityMonths(70)).toBe(56);
  });

  it('floors fractional ages', () => {
    expect(getAnnuityMonths(60.9)).toBe(139);
    expect(getAnnuityMonths(63.5)).toBe(117);
  });

  it('clamps outside 40-70', () => {
    expect(getAnnuityMonths(35)).toBe(233);
    expect(getAnnuityMonths(75)).toBe(56);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `pnpm test -- src/core/__tests__/annuity.test.ts`
Expected: FAIL，`Cannot find module '../annuity'`。

- [ ] **Step 3: 实现**

`types.ts` 按 spec §8.3 定义全部接口。`annuity.ts` 导出完整的 40–70 岁表，`getAnnuityMonths` 先 `Math.floor`，再夹到 40–70。

- [ ] **Step 4: 运行确认通过**

Run: `pnpm test -- src/core/__tests__/annuity.test.ts`
Expected: PASS（3 个用例）。

- [ ] **Step 5: 提交**

```bash
git add src/core/types.ts src/core/annuity.ts src/core/__tests__/annuity.test.ts
git commit -m "feat(core): add types and annuity months table"
```

---

### Task 3: 延迟退休、退休日期、最低缴费年限

**Files:**
- Create: `src/core/retirement.ts`
- Test: `src/core/__tests__/retirement.test.ts`

**Interfaces:**
- Consumes: `Sex`（Task 2）。
- Produces:
  - `legalRetirementAge(sex: Sex, birth: string): number`
  - `retirementDate(birth: string, age: number): string`
  - `minimumContributionYears(retirementYear: number): number`
  - `retirementAgeBounds(sex: Sex, birth: string): { legal: number; min: number; max: number }`

- [ ] **Step 1: 写失败测试**

```ts
// src/core/__tests__/retirement.test.ts
import { describe, expect, it } from 'vitest';
import { legalRetirementAge, minimumContributionYears, retirementAgeBounds, retirementDate } from '../retirement';

describe('legalRetirementAge', () => {
  it('does not delay cohorts before the reform starts', () => {
    expect(legalRetirementAge('male', '1964-12')).toBe(60);
  });

  it('delays male cohorts one month per four months', () => {
    expect(legalRetirementAge('male', '1965-01')).toBeCloseTo(60 + 1 / 12, 6);
    expect(legalRetirementAge('male', '1965-04')).toBeCloseTo(60 + 1 / 12, 6);
    expect(legalRetirementAge('male', '1965-05')).toBeCloseTo(60 + 2 / 12, 6);
  });

  it('caps male at 63', () => {
    expect(legalRetirementAge('male', '1976-08')).toBeCloseTo(62 + 11 / 12, 6);
    expect(legalRetirementAge('male', '1976-09')).toBe(63);
    expect(legalRetirementAge('male', '1990-01')).toBe(63);
  });

  it('handles female55 and female50 cohorts', () => {
    expect(legalRetirementAge('female55', '1970-01')).toBeCloseTo(55 + 1 / 12, 6);
    expect(legalRetirementAge('female55', '1981-09')).toBe(58);
    expect(legalRetirementAge('female50', '1975-01')).toBeCloseTo(50 + 1 / 12, 6);
    expect(legalRetirementAge('female50', '1984-12')).toBe(55);
  });
});

describe('retirementDate', () => {
  it('adds the age in months to the birth month', () => {
    expect(retirementDate('1965-01', 60 + 1 / 12)).toBe('2025-02');
    expect(retirementDate('1988-03', 63)).toBe('2051-03');
  });
});

describe('minimumContributionYears', () => {
  it('follows the 15 to 20 schedule', () => {
    expect(minimumContributionYears(2029)).toBe(15);
    expect(minimumContributionYears(2030)).toBe(15.5);
    expect(minimumContributionYears(2035)).toBe(18);
    expect(minimumContributionYears(2039)).toBe(20);
    expect(minimumContributionYears(2050)).toBe(20);
  });
});

describe('retirementAgeBounds', () => {
  it('allows minus/plus three years but not below the original age', () => {
    expect(retirementAgeBounds('male', '1988-03')).toEqual({ legal: 63, min: 60, max: 66 });
    expect(retirementAgeBounds('male', '1964-12')).toEqual({ legal: 60, min: 60, max: 63 });
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `pnpm test -- src/core/__tests__/retirement.test.ts`
Expected: FAIL，模块不存在。

- [ ] **Step 3: 实现**

按 spec §6.5 的基准月、步长、上限实现；月份差用 `(year * 12 + month)` 相减。`retirementDate` 把年龄换成 `Math.round(age * 12)` 个月后加回出生月，输出 `YYYY-MM`。最低年限按 spec §6.6。弹性区间：`min = max(原法定, legal - 3)`，`max = legal + 3`。

- [ ] **Step 4: 运行确认通过**

Run: `pnpm test -- src/core/__tests__/retirement.test.ts`
Expected: PASS。

- [ ] **Step 5: 提交**

```bash
git add src/core/retirement.ts src/core/__tests__/retirement.test.ts
git commit -m "feat(core): add delayed retirement and minimum contribution years"
```

---

### Task 4: 缴费累计与个人账户投影

**Files:**
- Create: `src/core/contribution.ts`
- Test: `src/core/__tests__/contribution.test.ts`

**Interfaces:**
- Consumes: `RegionPolicy`、`ContributionResult`、`Assumptions`、`Identity`（Task 2）。
- Produces: `accumulateContributions(input: ContributionInput): ContributionResult`，其中 `ContributionInput` 在 `contribution.ts` 内导出，字段为 `region`、`identity`、`birth`、`today`、`paidYears`、`pastRatio`、`accountBalance`、`ratio`、`monthlyPayment?`、`futureRatio`、`futureYears`、`retirementAge`、`assumptions`。

- [ ] **Step 1: 写失败测试**

```ts
// src/core/__tests__/contribution.test.ts
import { describe, expect, it } from 'vitest';
import { accumulateContributions } from '../contribution';
import { REGIONS } from '../../data/regions';

const base = {
  region: REGIONS.ln,
  identity: 'flexible' as const,
  birth: '1966-01',
  today: '2026-01-01',
  paidYears: 30,
  pastRatio: 0.6,
  accountBalance: 0,
  ratio: 0.6,
  futureRatio: 0.6,
  futureYears: 0,
  retirementAge: 60,
  assumptions: { baseGrowth: 0, accountRate: 0, pensionAdjust: 0 },
};

describe('accumulateContributions', () => {
  it('matches the static 60% fixture', () => {
    const r = accumulateContributions(base);
    expect(r.averageIndex).toBeCloseTo(0.6, 6);
    expect(r.accountContribTotal).toBeCloseTo(130550.4, 0);
    expect(r.pooledContribTotal).toBeCloseTo(195825.6, 0);
    expect(r.personalCashTotal).toBeCloseTo(326376, 0);
    expect(r.totalContribTotal).toBeCloseTo(326376, 0);
    expect(r.accountAtRetirement).toBeCloseTo(130550.4, 0);
  });

  it('matches the static 100% fixture', () => {
    const r = accumulateContributions({ ...base, pastRatio: 1, ratio: 1, futureRatio: 1 });
    expect(r.accountContribTotal).toBeCloseTo(217584, 0);
    expect(r.pooledContribTotal).toBeCloseTo(326376, 0);
    expect(r.personalCashTotal).toBeCloseTo(543960, 0);
  });

  it('stops contributions after futureYears', () => {
    const r = accumulateContributions({
      ...base,
      birth: '1988-03',
      today: '2026-01-01',
      paidYears: 10,
      retirementAge: 63,
      futureYears: 5,
    });
    expect(r.futureMonths).toBe(60);
    expect(r.totalMonths).toBe(180);
  });

  it('clamps a custom monthly payment to the regional base bounds', () => {
    const high = accumulateContributions({ ...base, paidYears: 0, monthlyPayment: 999999 });
    expect(high.ratioClamped).toBe(true);
    expect(high.effectiveRatio).toBeCloseTo(3, 6);

    const low = accumulateContributions({ ...base, paidYears: 0, monthlyPayment: 1 });
    expect(low.ratioClamped).toBe(true);
    expect(low.effectiveRatio).toBeCloseTo(0.6, 6);
  });

  it('treats employee pooled money as the employer share, not personal cash', () => {
    const r = accumulateContributions({ ...base, identity: 'employee' });
    expect(r.personalCashTotal).toBeCloseTo(130550.4, 0);
    expect(r.pooledContribTotal).toBeCloseTo(435168, 0);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `pnpm test -- src/core/__tests__/contribution.test.ts`
Expected: FAIL，`REGIONS` 与 `accumulateContributions` 不存在。

- [ ] **Step 3: 实现**

- 先做 `src/data/regions` 的最小导出（辽宁、上海、浙江、`index.ts`），数据取 spec §7.2；Task 7 再补校验测试。
- 过去月份基数：`avgWage / (1 + g) ** (k / 12) * pastRatio`；未来月份：`avgWage * (1 + g) ** (m / 12) * futureRatio`。
- 个人账户：从 `accountBalance` 起，每月先乘 `(1 + r/12)` 再加 `基数 × 8%`。
- `effectiveRatio`：有 `monthlyPayment` 时，`monthlyPayment / (avgWage * personalRate)`，personalRate 灵活就业 0.2、企业职工 0.08；再夹到 `[baseMin/avgWage, baseMax/avgWage]`。
- `futureMonths = min(futureYears * 12, 距退休月数)`；`totalMonths = paidYears * 12 + futureMonths`。
- `totalMonths` 为 0 时 `averageIndex` 取 `pastRatio`，避免除零得到 `NaN`。

- [ ] **Step 4: 运行确认通过**

Run: `pnpm test -- src/core/__tests__/contribution.test.ts`
Expected: PASS。

- [ ] **Step 5: 提交**

```bash
git add src/core/contribution.ts src/data/regions src/core/__tests__/contribution.test.ts
git commit -m "feat(core): accumulate contributions and project account balance"
```

---

### Task 5: 养老金、累计、回收线、继承、曲线

**Files:**
- Create: `src/core/pension.ts`
- Test: `src/core/__tests__/pension.test.ts`

**Interfaces:**
- Consumes: `ContributionResult`、`Assumptions`、`Identity`、`PensionResult`（Task 2）。
- Produces: `computePension(input: PensionInput): PensionResult`，`PensionInput` 字段为 `contributions`、`retirementAge`、`lifeExpectancy`、`assumptions`、`pensionBaseAtRetirement`、`identity`。

- [ ] **Step 1: 写失败测试**

```ts
// src/core/__tests__/pension.test.ts
import { describe, expect, it } from 'vitest';
import { computePension, type PensionInput } from '../pension';

const contrib60 = {
  effectiveRatio: 0.6,
  ratioClamped: false,
  averageIndex: 0.6,
  futureMonths: 0,
  totalMonths: 360,
  accountAtRetirement: 130550.4,
  accountContribTotal: 130550.4,
  pooledContribTotal: 195825.6,
  personalCashTotal: 326376,
  totalContribTotal: 326376,
};

const base: PensionInput = {
  contributions: contrib60,
  retirementAge: 60,
  lifeExpectancy: 80,
  assumptions: { baseGrowth: 0, accountRate: 0, pensionAdjust: 0 },
  pensionBaseAtRetirement: 7555,
  identity: 'flexible',
};

describe('computePension', () => {
  it('matches the static 60% fixture', () => {
    const r = computePension(base);
    expect(r.basicMonthly).toBeCloseTo(1813.2, 1);
    expect(r.accountMonthly).toBeCloseTo(939.2, 1);
    expect(r.totalMonthly).toBeCloseTo(2752.4, 1);
    expect(r.accountExhaustAge).toBeCloseTo(60 + 139 / 12, 6);
  });

  it('matches the static 100% fixture', () => {
    const r = computePension({
      ...base,
      contributions: {
        ...contrib60,
        effectiveRatio: 1,
        averageIndex: 1,
        accountAtRetirement: 217584,
        accountContribTotal: 217584,
        pooledContribTotal: 326376,
        personalCashTotal: 543960,
        totalContribTotal: 543960,
      },
    });
    expect(r.basicMonthly).toBeCloseTo(2266.5, 1);
    expect(r.accountMonthly).toBeCloseTo(1565.4, 1);
    expect(r.totalMonthly).toBeCloseTo(3831.9, 1);
  });

  it('computes cumulative payout and break-even ages', () => {
    const r = computePension(base);
    expect(r.cumulativeToLife).toBeCloseTo(2752.4 * 12 * 20, 0);
    expect(r.pooledBreakEvenAge).toBeCloseTo(60 + 195825.6 / 1813.2 / 12, 2);
    expect(r.totalBreakEvenAge).toBeCloseTo(60 + 326376 / 2752.4 / 12, 2);
    expect(r.valuePerExtraYear).toBeCloseTo(2752.4 * 12, 0);
  });

  it('calculates inheritable balance before and after account exhaustion', () => {
    const early = computePension({ ...base, lifeExpectancy: 65 });
    expect(early.inheritanceAtLife).toBeCloseTo(130550.4 - 60 * 939.2, 0);

    const late = computePension({ ...base, lifeExpectancy: 90 });
    expect(late.inheritanceAtLife).toBe(0);
  });

  it('handles a lifespan at or before retirement without NaN', () => {
    const r = computePension({ ...base, lifeExpectancy: 55 });
    expect(r.cumulativeToLife).toBe(0);
    expect(r.monthlyAtLife).toBe(0);
    expect(r.valuePerExtraYear).toBe(0);
    expect(r.inheritanceAtLife).toBeCloseTo(130550.4, 0);
    expect(Number.isNaN(r.totalMonthly)).toBe(false);
  });

  it('returns null break-even lines for employees', () => {
    const r = computePension({ ...base, identity: 'employee' });
    expect(r.pooledBreakEvenAge).toBeNull();
    expect(r.totalBreakEvenAge).toBeNull();
  });

  it('builds a yearly cumulative series through age 100', () => {
    const r = computePension(base);
    expect(r.series[0]).toEqual({ age: 60, cumulative: 0 });
    expect(r.series.at(-1)?.age).toBe(100);
    expect(r.series).toHaveLength(41);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `pnpm test -- src/core/__tests__/pension.test.ts`
Expected: FAIL，模块不存在。

- [ ] **Step 3: 实现**

- `basicMonthly = pensionBaseAtRetirement * (1 + averageIndex) / 2 * (totalMonths / 12) * 0.01`。
- `accountMonthly = accountAtRetirement / getAnnuityMonths(retirementAge)`。
- 累计：从退休月到寿命月逐月累加，第 m 个月的月养老金为 `totalMonthly * (1 + a) ** Math.floor(m / 12)`。
- 回收线：累计基础养老金首次 ≥ `pooledContribTotal` 的月份；累计总养老金首次 ≥ `totalContribTotal` 的月份；到 100 岁仍未达到返回 `null`。企业职工两条都返回 `null`。
- 继承：`max(0, accountAtRetirement - 已领月数 * accountMonthly)`。
- 曲线：退休年龄到 100 岁，每年一个点，累计值同口径。

- [ ] **Step 4: 运行确认通过**

Run: `pnpm test -- src/core/__tests__/pension.test.ts`
Expected: PASS。

- [ ] **Step 5: 提交**

```bash
git add src/core/pension.ts src/core/__tests__/pension.test.ts
git commit -m "feat(core): compute pension, break-even and inheritance"
```

---

### Task 6: 编排与补足/延缴场景

**Files:**
- Create: `src/core/calc.ts`
- Test: `src/core/__tests__/calc.test.ts`

**Interfaces:**
- Consumes: Task 3、4、5 的全部导出；`CalcInput`、`CalcResult`、`RegionPolicy`。
- Produces: `calculate(input: CalcInput, regions: Record<string, RegionPolicy>): CalcResult`。

- [ ] **Step 1: 写失败测试**

```ts
// src/core/__tests__/calc.test.ts
import { describe, expect, it } from 'vitest';
import { calculate } from '../calc';
import { REGIONS } from '../../data/regions';

const base = {
  regionId: 'ln' as const,
  identity: 'flexible' as const,
  sex: 'male' as const,
  birth: '1966-01',
  paidYears: 30,
  pastRatio: 0.6,
  accountBalance: 130550.4,
  ratio: 0.6,
  futureRatio: 0.6,
  futureYears: 0,
  lifeExpectancy: 80,
  assumptions: { baseGrowth: 0, accountRate: 0, pensionAdjust: 0 },
  today: '2026-01-01',
};

describe('calculate', () => {
  it('runs the static fixture end to end', () => {
    const r = calculate(base, REGIONS);
    expect(r.retirement.age).toBeCloseTo(60 + 4 / 12, 6);
    expect(r.monthly.total).toBeCloseTo(2752.4, 1);
    expect(r.qualification.meets).toBe(true);
    expect(r.fundedYears.total).toBe(30);
  });

  it('honours and clamps a retirement age override', () => {
    const early = calculate({ ...base, retirementAgeOverride: 58 }, REGIONS);
    expect(early.retirement.age).toBe(60);
    expect(early.retirement.overridden).toBe(true);
  });

  it('reports a shortfall and the earliest qualifying extension', () => {
    const r = calculate(
      { ...base, birth: '1970-01', paidYears: 5, futureYears: 5, accountBalance: 30000 },
      REGIONS,
    );
    expect(r.qualification.meets).toBe(false);
    expect(r.qualification.earliestQualifying?.age).toBeGreaterThan(r.retirement.age);
    expect(r.warnings).toContain('below-min-years');
  });

  it('flags the impossible case instead of inventing a pension', () => {
    const r = calculate(
      { ...base, birth: '1966-01', paidYears: 1, futureYears: 1, accountBalance: 5000 },
      REGIONS,
    );
    expect(r.qualification.meets).toBe(false);
    expect(r.qualification.impossible).toBe(true);
    expect(r.qualification.earliestQualifying).toBeUndefined();
  });

  it('warns when a custom payment is clamped', () => {
    const r = calculate({ ...base, monthlyPayment: 999999 }, REGIONS);
    expect(r.warnings).toContain('ratio-clamped');
  });

  it('warns when lifespan is before retirement', () => {
    const r = calculate({ ...base, lifeExpectancy: 55 }, REGIONS);
    expect(r.warnings).toContain('life-before-retirement');
    expect(r.cumulative.toLife).toBe(0);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `pnpm test -- src/core/__tests__/calc.test.ts`
Expected: FAIL，`calculate` 不存在。

- [ ] **Step 3: 实现**

- 解析地区；`retirementAge = clamp(override ?? legal, bounds.min, bounds.max)`。
- `S_ret = pensionBase * (1 + g) ** 距退休年数`。
- 调 `accumulateContributions`、`computePension`。
- 补足：若 `fundedYears.total < minimumContributionYears(退休年份)`，从法定退休月起逐月延长到 70 岁，找第一个满足当年最低年限的月份；找到就用"继续缴到该月"的参数再算一次，填 `earliestQualifying`；70 岁仍不满足则 `impossible = true`。
- 组装 `warnings`：年限不足、指数夹取、寿命早于退休。
- `series` 直接取 `PensionResult.series`。

- [ ] **Step 4: 运行确认通过**

Run: `pnpm test -- src/core/__tests__/calc.test.ts`
Expected: PASS。

- [ ] **Step 5: 提交**

```bash
git add src/core/calc.ts src/core/__tests__/calc.test.ts
git commit -m "feat(core): orchestrate calculation and qualification scenarios"
```

---

### Task 7: 地区数据与自定义地区

**Files:**
- Modify: `src/data/regions/{ln,sh,zj}.ts`、`src/data/regions/index.ts`
- Create: `src/data/regions/custom.ts`
- Test: `src/data/regions/__tests__/regions.test.ts`

**Interfaces:**
- Consumes: `RegionPolicy`（Task 2）。
- Produces: `REGIONS: Record<'ln' | 'sh' | 'zj', RegionPolicy>`；`getRegion(id: RegionId, customBases?: { pensionBase: number; base60: number }): RegionPolicy`。

- [ ] **Step 1: 写失败测试**

```ts
// src/data/regions/__tests__/regions.test.ts
import { describe, expect, it } from 'vitest';
import { REGIONS, getRegion } from '../index';

describe('region data', () => {
  it.each(Object.values(REGIONS))('$name tiers match the average wage', (region) => {
    expect(region.rates.account).toBe(0.08);
    expect(region.rates.flexibleTotal).toBe(0.2);
    expect(region.sources.length).toBeGreaterThan(0);
    for (const tier of region.tiers) {
      expect(tier.base).toBeCloseTo(region.avgWage * tier.ratio, -1);
      expect(tier.base).toBeGreaterThanOrEqual(region.baseMin - 1);
      expect(tier.base).toBeLessThanOrEqual(region.baseMax + 1);
    }
  });

  it('does not invent 70% or 90% tiers for Shanghai', () => {
    const ratios = REGIONS.sh.tiers.map((t) => t.ratio);
    expect(ratios).not.toContain(0.7);
    expect(ratios).not.toContain(0.9);
  });

  it('builds a custom region from a pension base and a 60% base', () => {
    const custom = getRegion('custom', { pensionBase: 7000, base60: 4200 });
    expect(custom.avgWage).toBeCloseTo(7000, 6);
    expect(custom.tiers.find((t) => t.ratio === 1)?.base).toBeCloseTo(7000, 0);
    expect(custom.tiers.find((t) => t.ratio === 3)?.base).toBeCloseTo(21000, 0);
    expect(custom.name).toContain('手动');
  });

  it('throws when custom bases are missing', () => {
    expect(() => getRegion('custom')).toThrow();
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `pnpm test -- src/data/regions/__tests__/regions.test.ts`
Expected: FAIL，`getRegion` 不存在。

- [ ] **Step 3: 实现**

三地数据按 spec §7.2；浙江 `notes` 标注"推算值"。`custom.ts` 用 `avgWage = base60 / 0.6`，`baseMin = base60`，`baseMax = base60 * 5`，档位 0.6–3.0，`sources: []` 但 `notes: '用户手动输入，请以参保地公布为准'`。

- [ ] **Step 4: 运行确认通过**

Run: `pnpm test -- src/data/regions/__tests__/regions.test.ts`
Expected: PASS。

- [ ] **Step 5: 提交**

```bash
git add src/data/regions src/data/regions/__tests__
git commit -m "feat(data): add regional policies and custom region"
```

---

### Task 8: URL 状态、格式化、埋点

**Files:**
- Create: `src/lib/urlState.ts`、`src/lib/format.ts`、`src/lib/analytics.ts`、`src/lib/defaults.ts`
- Test: `src/lib/__tests__/urlState.test.ts`、`src/lib/__tests__/format.test.ts`、`src/lib/__tests__/analytics.test.ts`

**Interfaces:**
- Consumes: `CalcInput`（Task 2）。
- Produces:
  - `encodeState(input: CalcInput): string`
  - `decodeState(search: string): Partial<CalcInput> | null`
  - `formatCurrency(n: number): string`、`formatWan(n: number): string`、`formatAge(years: number): string`
  - `track(name: EventName, props?: Record<string, string | number>): void`
  - `DEFAULT_INPUT: CalcInput`

- [ ] **Step 1: 写失败测试**

```ts
// src/lib/__tests__/urlState.test.ts
import { describe, expect, it } from 'vitest';
import { decodeState, encodeState } from '../urlState';

const input = {
  regionId: 'ln' as const,
  identity: 'flexible' as const,
  sex: 'male' as const,
  birth: '1988-03',
  paidYears: 12,
  pastRatio: 0.6,
  accountBalance: 85000,
  ratio: 0.6,
  futureRatio: 0.8,
  futureYears: 25,
  lifeExpectancy: 85,
  assumptions: { baseGrowth: 0.03, accountRate: 0.03, pensionAdjust: 0.02 },
  today: '2026-12-17',
};

describe('url state', () => {
  it('round-trips all calculator fields', () => {
    expect(decodeState(encodeState(input))).toEqual(expect.objectContaining({
      regionId: 'ln',
      birth: '1988-03',
      paidYears: 12,
      accountBalance: 85000,
      ratio: 0.6,
      futureRatio: 0.8,
      futureYears: 25,
      lifeExpectancy: 85,
    }));
  });

  it('encodes a custom region', () => {
    const encoded = encodeState({ ...input, regionId: 'custom', customBases: { pensionBase: 7000, base60: 4200 } });
    expect(decodeState(encoded)?.customBases).toEqual({ pensionBase: 7000, base60: 4200 });
  });

  it('returns null for malformed or unknown input', () => {
    expect(decodeState('?r=xx&b=bad&y=abc')).toBeNull();
    expect(decodeState('')).toBeNull();
  });
});
```

```ts
// src/lib/__tests__/format.test.ts
import { describe, expect, it } from 'vitest';
import { formatAge, formatCurrency, formatWan } from '../format';

describe('format', () => {
  it('formats currency with zh-CN grouping', () => {
    expect(formatCurrency(4280)).toBe('4,280');
  });

  it('formats ten-thousands with one decimal', () => {
    expect(formatWan(964000)).toBe('96.4 万');
    expect(formatWan(10000)).toBe('1.0 万');
  });

  it('formats fractional ages', () => {
    expect(formatAge(60 + 139 / 12)).toBe('71 岁 7 个月');
    expect(formatAge(63)).toBe('63 岁');
  });
});
```

```ts
// src/lib/__tests__/analytics.test.ts
import { describe, expect, it } from 'vitest';
import { track } from '../analytics';

describe('track', () => {
  it('is a no-op without a provider', () => {
    expect(() => track('share_open', { region: 'ln' })).not.toThrow();
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `pnpm test -- src/lib`
Expected: FAIL，模块不存在。

- [ ] **Step 3: 实现**

短键按 spec §8.4；`decodeState` 先校验 `regionId`、`birth` 格式、数值范围，任一非法返回 `null`。格式化用 `Intl.NumberFormat('zh-CN')`。`track` 在 `window` 不存在或无 provider 时直接返回。

- [ ] **Step 4: 运行确认通过**

Run: `pnpm test -- src/lib`
Expected: PASS。

- [ ] **Step 5: 提交**

```bash
git add src/lib
git commit -m "feat(lib): add url state, formatting and analytics no-op"
```

---

### Task 9: 输入面板

**Files:**
- Create: `src/components/InputPanel.tsx`
- Test: `src/components/__tests__/InputPanel.test.tsx`

**Interfaces:**
- Consumes: `CalcInput`、`RegionPolicy`、`getRegion`。
- Produces: `InputPanel({ value, onChange, regions }: { value: CalcInput; onChange: (patch: Partial<CalcInput>) => void; regions: Record<string, RegionPolicy> })`。

- [ ] **Step 1: 写失败测试**

```tsx
// @vitest-environment jsdom
// src/components/__tests__/InputPanel.test.tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { InputPanel } from '../InputPanel';
import { REGIONS } from '../../data/regions';
import { DEFAULT_INPUT } from '../../lib/defaults';

describe('InputPanel', () => {
  it('renders only the tiers the region provides', async () => {
    render(<InputPanel value={{ ...DEFAULT_INPUT, regionId: 'sh' }} onChange={vi.fn()} regions={REGIONS} />);
    expect(screen.getByRole('button', { name: '60%' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '70%' })).not.toBeInTheDocument();
  });

  it('switches region and keeps the tier valid', async () => {
    const onChange = vi.fn();
    render(<InputPanel value={DEFAULT_INPUT} onChange={onChange} regions={REGIONS} />);
    await userEvent.selectOptions(screen.getByLabelText('参保地'), 'sh');
    expect(onChange).toHaveBeenCalledWith({ regionId: 'sh', ratio: 0.6 });
  });

  it('recomputes monthly payment when the tier changes', async () => {
    const onChange = vi.fn();
    render(<InputPanel value={DEFAULT_INPUT} onChange={onChange} regions={REGIONS} />);
    await userEvent.click(screen.getByRole('button', { name: '100%' }));
    expect(onChange).toHaveBeenCalledWith({ ratio: 1, monthlyPayment: 7555 * 0.2 });
  });

  it('reveals advanced assumptions on demand', async () => {
    render(<InputPanel value={DEFAULT_INPUT} onChange={vi.fn()} regions={REGIONS} />);
    expect(screen.queryByLabelText('计发基数年增长')).not.toBeInTheDocument();
    await userEvent.click(screen.getByText('高级假设'));
    expect(screen.getByLabelText('计发基数年增长')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `pnpm test -- src/components/__tests__/InputPanel.test.tsx`
Expected: FAIL，组件不存在。

- [ ] **Step 3: 实现**

按 spec §5.2 的字段与默认值；档位按钮遍历 `region.tiers`；切地区时把 `ratio` 夹到可用档位；手动改月缴时调用 `onChange({ monthlyPayment })`；出生年月用 `<input type="month">`；高级假设默认折叠。

- [ ] **Step 4: 运行确认通过**

Run: `pnpm test -- src/components/__tests__/InputPanel.test.tsx`
Expected: PASS。

- [ ] **Step 5: 提交**

```bash
git add src/components/InputPanel.tsx src/components/__tests__/InputPanel.test.tsx
git commit -m "feat(ui): add input panel with regional tiers"
```

---

### Task 10: 结论面板

**Files:**
- Create: `src/components/ResultPanel.tsx`
- Test: `src/components/__tests__/ResultPanel.test.tsx`

**Interfaces:**
- Consumes: `CalcResult`、`formatCurrency`、`formatWan`、`formatAge`。
- Produces: `ResultPanel({ result, onShare }: { result: CalcResult; onShare: () => void })`。

- [ ] **Step 1: 写失败测试**

```tsx
// @vitest-environment jsdom
// src/components/__tests__/ResultPanel.test.tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ResultPanel } from '../ResultPanel';
import { calculate } from '../../core/calc';
import { REGIONS } from '../../data/regions';
import { DEFAULT_INPUT } from '../../lib/defaults';

const base = {
  ...DEFAULT_INPUT,
  birth: '1966-01',
  paidYears: 30,
  accountBalance: 130550.4,
  futureYears: 0,
  assumptions: { baseGrowth: 0, accountRate: 0, pensionAdjust: 0 },
  today: '2026-01-01',
};

describe('ResultPanel', () => {
  it('shows the headline, breakdown and recovery labels', () => {
    const result = calculate(base, REGIONS);
    render(<ResultPanel result={result} onShare={vi.fn()} />);
    expect(screen.getByText('2,752')).toBeInTheDocument();
    expect(screen.getByText(/1,813/)).toBeInTheDocument();
    expect(screen.getByText(/939/)).toBeInTheDocument();
    expect(screen.getByText(/缴费回收/)).toBeInTheDocument();
  });

  it('hides pooled and total recovery lines for employees', () => {
    const result = calculate({ ...base, identity: 'employee' }, REGIONS);
    render(<ResultPanel result={result} onShare={vi.fn()} />);
    expect(screen.queryByText(/统筹回收/)).not.toBeInTheDocument();
    expect(screen.getByText(/个人缴费.*可继承/)).toBeInTheDocument();
  });

  it('shows the qualification card when years are short', () => {
    const result = calculate({ ...base, birth: '1970-01', paidYears: 5, futureYears: 5 }, REGIONS);
    render(<ResultPanel result={result} onShare={vi.fn()} />);
    expect(screen.getByRole('status')).toHaveTextContent('最低');
  });

  it('calls onShare from the share button', async () => {
    const onShare = vi.fn();
    render(<ResultPanel result={calculate(base, REGIONS)} onShare={onShare} />);
    await userEvent.click(screen.getByRole('button', { name: /生成.*卡片/ }));
    expect(onShare).toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `pnpm test -- src/components/__tests__/ResultPanel.test.tsx`
Expected: FAIL，组件不存在。

- [ ] **Step 3: 实现**

按 spec §5.3 输出；`qualification.meets === false` 时渲染 `role="status"` 提示；`impossible` 时只显示"无法按月领取"与建议；企业职工不渲染统筹/总缴费回收，改为可继承说明；所有金额用 `formatCurrency`。

- [ ] **Step 4: 运行确认通过**

Run: `pnpm test -- src/components/__tests__/ResultPanel.test.tsx`
Expected: PASS。

- [ ] **Step 5: 提交**

```bash
git add src/components/ResultPanel.tsx src/components/__tests__/ResultPanel.test.tsx
git commit -m "feat(ui): add result panel with qualification states"
```

---

### Task 11: 累计领取曲线

**Files:**
- Create: `src/components/PayoutChart.tsx`
- Test: `src/components/__tests__/PayoutChart.test.ts`

**Interfaces:**
- Consumes: `CalcResult.series`、`result.contributions.total`、`result.breakEven`。
- Produces:
  - `buildChartPoints(series: Array<{ age: number; cumulative: number }>, box: ChartBox): Array<{ x: number; y: number }>`
  - `buildMarkers(result: CalcResult, box: ChartBox): Array<{ x: number; label: string }>`
  - `PayoutChart({ result }: { result: CalcResult })`

- [ ] **Step 1: 写失败测试**

```ts
// src/components/__tests__/PayoutChart.test.ts
import { describe, expect, it } from 'vitest';
import { buildChartPoints, buildMarkers } from '../PayoutChart';
import { calculate } from '../../core/calc';
import { REGIONS } from '../../data/regions';
import { DEFAULT_INPUT } from '../../lib/defaults';

const box = { width: 600, height: 240, minAge: 55, maxAge: 100, maxY: 1200000 };

describe('chart geometry', () => {
  it('maps ages and amounts into the box', () => {
    const points = buildChartPoints([
      { age: 60, cumulative: 0 },
      { age: 100, cumulative: 1200000 },
    ], box);
    expect(points[0].x).toBeCloseTo(600 * (5 / 45), 0);
    expect(points[0].y).toBe(240);
    expect(points[1].x).toBeCloseTo(600, 0);
    expect(points[1].y).toBeCloseTo(0, 0);
  });

  it('marks account exhaustion and recovery ages', () => {
    const result = calculate({
      ...DEFAULT_INPUT,
      birth: '1966-01',
      paidYears: 30,
      accountBalance: 130550.4,
      futureYears: 0,
      assumptions: { baseGrowth: 0, accountRate: 0, pensionAdjust: 0 },
      today: '2026-01-01',
    }, REGIONS);
    const labels = buildMarkers(result, box).map((m) => m.label);
    expect(labels).toContain('账户领完');
    expect(labels).toContain('统筹回收');
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `pnpm test -- src/components/__tests__/PayoutChart.test.ts`
Expected: FAIL，模块不存在。

- [ ] **Step 3: 实现**

纯函数算坐标；组件用 `<svg viewBox="0 0 600 240" role="img" aria-label="累计领取曲线">`，画累计线、缴费水平线、回本竖线；`pooledAge`/`totalAge` 为 `null` 时不画对应标记。

- [ ] **Step 4: 运行确认通过**

Run: `pnpm test -- src/components/__tests__/PayoutChart.test.ts`
Expected: PASS。

- [ ] **Step 5: 提交**

```bash
git add src/components/PayoutChart.tsx src/components/__tests__/PayoutChart.test.ts
git commit -m "feat(ui): add cumulative payout chart"
```

---

### Task 12: 分享卡片

**Files:**
- Create: `src/components/ShareCard.tsx`
- Test: `src/components/__tests__/ShareCard.test.ts`

**Interfaces:**
- Consumes: `CalcResult`、`formatWan`、`formatCurrency`。
- Produces:
  - `buildCardModel(result: CalcResult, siteUrl: string): CardModel`
  - `renderCardToDataUrl(model: CardModel): Promise<string>`
  - `ShareCard({ result, siteUrl }: { result: CalcResult; siteUrl: string })`

- [ ] **Step 1: 写失败测试**

```ts
// src/components/__tests__/ShareCard.test.ts
import { describe, expect, it } from 'vitest';
import { buildCardModel } from '../ShareCard';
import { calculate } from '../../core/calc';
import { REGIONS } from '../../data/regions';
import { DEFAULT_INPUT } from '../../lib/defaults';

describe('buildCardModel', () => {
  it('puts the headline numbers on a 1080x1440 card', () => {
    const result = calculate({
      ...DEFAULT_INPUT,
      birth: '1966-01',
      paidYears: 30,
      accountBalance: 130550.4,
      futureYears: 0,
      assumptions: { baseGrowth: 0, accountRate: 0, pensionAdjust: 0 },
      today: '2026-01-01',
    }, REGIONS);
    const model = buildCardModel(result, 'https://example.com');
    expect(model.width).toBe(1080);
    expect(model.height).toBe(1440);
    expect(model.headline).toContain('2,752');
    expect(model.rows.map((r) => r.label)).toEqual(['每月领取', '累计领取', '账户领完']);
    expect(model.disclaimer).toContain('仅供参考');
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `pnpm test -- src/components/__tests__/ShareCard.test.ts`
Expected: FAIL，模块不存在。

- [ ] **Step 3: 实现**

`buildCardModel` 只拼数据，不碰 canvas；`renderCardToDataUrl` 用 2D canvas 画背景、标题、三行数字、二维码（`qrcode` 包，`pnpm add qrcode`）、免责声明。中文字体用 `"PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif`。

- [ ] **Step 4: 运行确认通过**

Run: `pnpm test -- src/components/__tests__/ShareCard.test.ts`
Expected: PASS。

- [ ] **Step 5: 手动验证**

Run: `pnpm dev`，在浏览器点"生成我的测算卡片"，确认下载的 PNG 为 1080×1440、中文不糊、二维码可扫。

- [ ] **Step 6: 提交**

```bash
git add src/components/ShareCard.tsx src/components/__tests__/ShareCard.test.ts
git commit -m "feat(ui): add share card model and canvas renderer"
```

---

### Task 13: 页面组装、SEO、方法页、免责声明

**Files:**
- Create: `src/layouts/BaseLayout.astro`、`src/pages/method.astro`、`src/data/copy.ts`、`src/components/CTA.tsx`、`src/components/Calculator.tsx`、`public/qr-placeholder.svg`
- Modify: `src/pages/index.astro`
- Test: `scripts/check-static.mjs`（构建后检查静态 HTML 关键文本）

**Interfaces:**
- Consumes: `InputPanel`、`ResultPanel`、`PayoutChart`、`ShareCard`、`calculate`、`decodeState`、`encodeState`、`track`。
- Produces: 可构建的首页与方法页；`Calculator({ initial }: { initial?: Partial<CalcInput> })`；`COPY.disclaimer`、`COPY.cta`、`COPY.faq`。

- [ ] **Step 1: 写失败检查**

```js
// scripts/check-static.mjs
import { readFileSync } from 'node:fs';

const checks = [
  ['dist/index.html', ['养老账本', '免责声明', '测算']],
  ['dist/method/index.html', ['计发月数', '数据版本', '计发基数']],
];

for (const [file, needles] of checks) {
  const html = readFileSync(file, 'utf8');
  for (const needle of needles) {
    if (!html.includes(needle)) throw new Error(`${file} missing ${needle}`);
  }
}
console.log('static checks passed');
```

- [ ] **Step 2: 运行确认失败**

Run: `pnpm build && node scripts/check-static.mjs`
Expected: FAIL，缺少 `dist/method/index.html` 或关键文本。

- [ ] **Step 3: 写布局、文案与 CTA**

- `BaseLayout.astro`：`title`、`description`、`canonical`、OG、`lang="zh-CN"`；不加载外部字体。
- `copy.ts`：`disclaimer`、`cta`（默认"关注公众号，获取测算方法与更新"）、`faq`。
- `CTA.tsx`：读 `public/qr-placeholder.svg`，文案从 `COPY` 取。
- `public/qr-placeholder.svg`：240×240 占位图，中间写"二维码待替换"。

- [ ] **Step 4: 组装首页与计算器**

- `Calculator.tsx`：组装 `InputPanel`、`ResultPanel`、`PayoutChart`、`ShareCard`；挂载时读 URL/localStorage，变更时防抖写入 URL；`today` 只在挂载时取一次；参数变化调 `track('param_change')`，生成卡片调 `track('share_open')`，点 CTA 调 `track('cta_click')`。
- `index.astro`：静态 H1、副标题、`<Calculator client:load />`、FAQ、免责声明；免责声明必须在静态 HTML 里，不能只在 React 岛内。

- [ ] **Step 5: 写方法页**

`method.astro`：公式、计发月数表、延迟退休规则、最低年限、数据来源、假设与局限。

- [ ] **Step 6: 运行确认通过**

Run: `pnpm build && node scripts/check-static.mjs`
Expected: `static checks passed`。

- [ ] **Step 7: 提交**

```bash
git add src/layouts src/pages src/data/copy.ts src/components/CTA.tsx src/components/Calculator.tsx scripts/check-static.mjs public/qr-placeholder.svg
git commit -m "feat: assemble page, SEO and method notes"
```

---

### Task 14: 部署

**Files:**
- Create: `.github/workflows/deploy.yml`
- Modify: `README.md`、`astro.config.mjs`（若需补 env 读取）

**Interfaces:**
- Produces: push 到 `main` 后 GitHub Pages 自动发布；Cloudflare Pages 与 EdgeOne Pages 使用 `pnpm build`、输出 `dist`。

- [ ] **Step 1: 写工作流**

```yaml
name: Deploy to GitHub Pages
on:
  push:
    branches: [main]
permissions:
  contents: read
  pages: write
  id-token: write
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: pnpm build
        env:
          PUBLIC_SITE_URL: https://cnrevol.github.io
          BASE_PATH: /pension-ledger
      - uses: actions/upload-pages-artifact@v3
        with: { path: dist }
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment: github-pages
    steps:
      - uses: actions/deploy-pages@v4
```

- [ ] **Step 2: 验证两种 base**

Run:
```bash
PUBLIC_SITE_URL=https://cnrevol.github.io BASE_PATH=/pension-ledger pnpm build
PUBLIC_SITE_URL=https://example.com BASE_PATH=/ pnpm build
```
Expected: 两次都成功；第一次 `dist/index.html` 的资源路径带 `/pension-ledger/`。

- [ ] **Step 3: 更新 README**

写清三个 host 的构建命令、输出目录、环境变量；注明 EdgeOne 是国内主入口，GitHub/Cloudflare 为备份。

- [ ] **Step 4: 提交并推送**

```bash
git add .github/workflows/deploy.yml README.md astro.config.mjs
git commit -m "ci: deploy static build to github pages"
git push
```

- [ ] **Step 5: 手动开启 Pages**

在 GitHub 仓库 Settings → Pages 选择 "GitHub Actions"；等第一次工作流跑完，访问 `https://cnrevol.github.io/pension-ledger/`。

---

### Task 15: 最终验收

**Files:**
- Modify: 按发现的问题就地修

- [ ] **Step 1: 全量测试与覆盖率**

Run: `pnpm coverage`
Expected: 全部 PASS；`src/core` lines/functions ≥ 90%，branches ≥ 85%。

- [ ] **Step 2: 构建与静态检查**

Run: `pnpm build && node scripts/check-static.mjs`
Expected: `static checks passed`。

- [ ] **Step 3: 手机视口手动验收**

在 375×812 下确认：

- 一屏内看到月养老金与累计领取；
- 改档位/寿命实时重算；
- 链接复制到新标签能还原方案；
- 生成卡片可下载，二维码可扫；
- 免责声明与数据版本可见；
- 企业职工模式不出现统筹回收线；
- 上海模式只有 60/80/100/200/300 档。

- [ ] **Step 4: 提交修复**

```bash
git add -A
git commit -m "fix: address p0 acceptance findings"
git push
```

---

## 计划自检

- **Spec 覆盖**：§5 产品形态 → Task 9–13；§6 计算模型 → Task 2–6；§7 数据 → Task 7；§8 架构/URL/埋点/部署 → Task 1、8、13、14；§9 合规 → Task 13；§10 P0 → 全部任务；§11 指标 → Task 8 埋点 + Task 15 验收。
- **类型一致性**：`ContributionResult` 与 `PensionResult` 在 Task 2 定义，Task 4/5 使用；`calculate(input, regions)` 在 Task 6 定义，Task 10 使用；`buildCardModel(result, siteUrl)` 在 Task 12 定义。
- **Review Focus 测试**：六类输入分别落在 Task 3、6、5、4、8、7/9/10。
- **未决项**：二维码图片与规范域名是上线前的外部输入（spec §8.7），不阻塞 Task 1–14；Task 13 用占位图，Task 14 用默认域名。
