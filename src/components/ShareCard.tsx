import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import type { CalcResult } from '../core/types';
import { track } from '../lib/analytics';
import { formatAge, formatCurrency, formatWan } from '../lib/format';
import { buildChartData } from './PayoutChart';

const SERIF = '"FangSong", "STFangsong", "Songti SC", serif';
const SANS = '"PingFang SC", "Microsoft YaHei", sans-serif';
const INK = '#1b2430';
const MUTED = '#6b7280';
const LINE = '#d9ddd5';
const SEAL = '#b23a2e';
const PAYOUT = '#b5552f';
const CONTRIBUTION = '#1f6f9e';

export interface CardModel {
  width: number;
  height: number;
  headline: string;
  breakdown: string;
  summary: string;
  scenario: Array<{ label: string; value: string }>;
  rows: Array<{ label: string; value: string }>;
  disclaimer: string;
  qrUrl: string;
  chart: {
    startAge: number;
    endAge: number;
    retirement: number;
    lifeExpectancy: number;
    payout: Array<{ age: number; value: number }>;
    contribution: Array<{ age: number; value: number }>;
    breakEven: number | null;
  };
}

export function buildCardModel(result: CalcResult, siteUrl: string): CardModel {
  const chart = buildChartData(result);
  const identityLabel = result.identity === 'flexible' ? '灵活就业' : '企业职工';

  return {
    width: 1080,
    height: 1440,
    headline: formatCurrency(result.monthly.total),
    breakdown: `基础 ${formatCurrency(result.monthly.basic)} + 个人账户 ${formatCurrency(result.monthly.account)}`,
    summary: `活到 ${Math.round(result.lifeExpectancy)} 岁，累计领取 ${formatWan(result.cumulative.toLife)}`,
    scenario: [
      { label: '参保地', value: result.region.name },
      { label: '身份', value: identityLabel },
      { label: '退休', value: formatAge(result.retirement.age) },
      { label: '缴费年限', value: `${result.fundedYears.total.toFixed(1)} 年` },
    ],
    rows: [
      { label: `累计领取（到 ${Math.round(result.lifeExpectancy)} 岁）`, value: formatWan(result.cumulative.toLife) },
      { label: '全部缴费回收', value: result.breakEven.totalAge === null ? '—' : formatAge(result.breakEven.totalAge) },
      { label: '账户领完', value: formatAge(result.breakEven.accountExhaustAge) },
      { label: '多活一年', value: `+${formatCurrency(result.cumulative.valuePerExtraYear)}` },
    ],
    disclaimer: '测算结果仅供参考，不构成投资、保险或法律建议。政策以当地社保部门公布为准。',
    qrUrl: siteUrl,
    chart: {
      startAge: chart.startAge,
      endAge: chart.endAge,
      retirement: chart.retirement,
      lifeExpectancy: result.lifeExpectancy,
      payout: chart.payout,
      contribution: chart.contribution,
      breakEven: result.breakEven.totalAge,
    },
  };
}

function drawChart(ctx: CanvasRenderingContext2D, model: CardModel) {
  const { chart } = model;
  const x0 = 122;
  const x1 = 1006;
  const y0 = 600;
  const y1 = 892;
  const maxY = Math.max(
    ...chart.payout.map((point) => point.value),
    ...chart.contribution.map((point) => point.value),
    1,
  ) * 1.08;
  const x = (age: number) => x0 + ((age - chart.startAge) / (chart.endAge - chart.startAge)) * (x1 - x0);
  const y = (value: number) => y1 - (value / maxY) * (y1 - y0);

  ctx.strokeStyle = '#dfe3dc';
  ctx.lineWidth = 1;
  ctx.font = `16px ${SANS}`;
  ctx.fillStyle = '#8a94a3';
  for (const ratio of [0, 0.5, 1]) {
    const yy = y(maxY * ratio);
    ctx.beginPath();
    ctx.moveTo(x0, yy);
    ctx.lineTo(x1, yy);
    ctx.stroke();
    ctx.textAlign = 'right';
    ctx.fillText(String(Math.round((maxY * ratio) / 10000)), x0 - 10, yy + 5);
  }
  ctx.textAlign = 'left';
  ctx.fillText('万元', x0 - 42, y0 - 14);

  const ticks: number[] = [];
  for (let age = Math.ceil(chart.startAge / 10) * 10; age <= chart.endAge; age += 10) ticks.push(age);
  if (!ticks.includes(chart.endAge)) ticks.push(chart.endAge);
  for (const age of ticks) {
    const xx = x(age);
    ctx.strokeStyle = '#eef0ea';
    ctx.beginPath();
    ctx.moveTo(xx, y0);
    ctx.lineTo(xx, y1);
    ctx.stroke();
    ctx.fillStyle = '#8a94a3';
    ctx.textAlign = 'center';
    ctx.fillText(String(age), xx, y1 + 20);
  }
  ctx.textAlign = 'left';

  const stroke = (points: Array<{ age: number; value: number }>) => {
    ctx.beginPath();
    points.forEach((point, index) => {
      const px = x(point.age);
      const py = y(point.value);
      if (index === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  };

  ctx.strokeStyle = CONTRIBUTION;
  ctx.lineWidth = 3;
  stroke(chart.contribution);
  ctx.strokeStyle = PAYOUT;
  ctx.lineWidth = 4;
  stroke(chart.payout);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 4]);
  for (const age of [chart.retirement, chart.lifeExpectancy]) {
    ctx.beginPath();
    ctx.moveTo(x(age), y0);
    ctx.lineTo(x(age), y1);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  ctx.fillStyle = INK;
  ctx.font = `16px ${SANS}`;
  ctx.fillText(`退休 ${Math.round(chart.retirement)} 岁`, x(chart.retirement) + 6, y0 + 18);
  ctx.fillText(
    `预期 ${Math.round(chart.lifeExpectancy)} 岁`,
    Math.min(x(chart.lifeExpectancy) - 104, x1 - 104),
    y0 + 18,
  );

  const lifePoint = chart.payout.find((point) => point.age >= chart.lifeExpectancy)
    ?? chart.payout[chart.payout.length - 1];
  if (lifePoint) {
    ctx.beginPath();
    ctx.arc(x(chart.lifeExpectancy), y(lifePoint.value), 6, 0, Math.PI * 2);
    ctx.fillStyle = PAYOUT;
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = `bold 18px ${SERIF}`;
    ctx.textAlign = 'right';
    ctx.fillText(model.rows[0]?.value ?? '', x(chart.lifeExpectancy) - 12, y(lifePoint.value) - 12);
    ctx.textAlign = 'left';
  }

  if (chart.breakEven !== null) {
    const contributionValue = chart.contribution[chart.contribution.length - 1]?.value ?? 0;
    ctx.beginPath();
    ctx.arc(x(chart.breakEven), y(contributionValue), 6, 0, Math.PI * 2);
    ctx.fillStyle = PAYOUT;
    ctx.fill();
  }
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const char of text) {
    if (ctx.measureText(line + char).width > maxWidth) {
      lines.push(line);
      line = char;
    } else {
      line += char;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export async function renderCardToDataUrl(model: CardModel): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = model.width;
  canvas.height = model.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D not available');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, model.width, model.height);

  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(24, 24, 1032, 1392, 16);
    ctx.stroke();
  } else {
    ctx.strokeRect(24, 24, 1032, 1392);
  }

  ctx.fillStyle = INK;
  ctx.font = `bold 40px ${SERIF}`;
  ctx.fillText('养老账本', 72, 104);
  ctx.fillStyle = MUTED;
  ctx.font = `22px ${SANS}`;
  ctx.fillText('养老保险个人账户测算单', 72, 142);

  ctx.strokeStyle = SEAL;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(930, 108, 42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(178,58,46,0.55)';
  ctx.beginPath();
  ctx.arc(930, 108, 36, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = SEAL;
  ctx.font = `15px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.fillText('测算', 930, 104);
  ctx.fillText('专用', 930, 124);
  ctx.textAlign = 'left';

  ctx.fillStyle = SEAL;
  ctx.fillRect(72, 178, 936, 2);

  model.scenario.forEach((item, index) => {
    const columnX = [72, 300, 540, 780][index] ?? 72;
    ctx.fillStyle = MUTED;
    ctx.font = `17px ${SANS}`;
    ctx.fillText(item.label, columnX, 222);
    ctx.fillStyle = INK;
    ctx.font = `bold 24px ${SERIF}`;
    ctx.fillText(item.value, columnX, 254);
  });

  ctx.fillStyle = MUTED;
  ctx.font = `20px ${SANS}`;
  ctx.fillText('每月养老金', 72, 330);
  ctx.fillStyle = INK;
  ctx.font = `bold 88px ${SERIF}`;
  ctx.fillText(model.headline, 72, 430);
  const numberWidth = ctx.measureText(model.headline).width;
  ctx.fillStyle = MUTED;
  ctx.font = `24px ${SANS}`;
  ctx.fillText('元/月', 72 + numberWidth + 12, 430);
  ctx.font = `20px ${SANS}`;
  ctx.fillText(model.breakdown, 72, 466);
  ctx.fillText(model.summary, 72, 496);

  ctx.fillStyle = PAYOUT;
  ctx.fillRect(72, 540, 20, 4);
  ctx.fillStyle = INK;
  ctx.font = `17px ${SANS}`;
  ctx.fillText('累计领取', 100, 547);
  ctx.fillStyle = CONTRIBUTION;
  ctx.fillRect(212, 540, 20, 4);
  ctx.fillStyle = INK;
  ctx.fillText('累计缴费', 240, 547);

  drawChart(ctx, model);

  ctx.fillStyle = LINE;
  ctx.fillRect(72, 930, 936, 1);

  let rowY = 980;
  for (const row of model.rows) {
    ctx.fillStyle = MUTED;
    ctx.font = `22px ${SANS}`;
    ctx.fillText(row.label, 72, rowY);
    ctx.fillStyle = INK;
    ctx.font = `bold 26px ${SERIF}`;
    ctx.textAlign = 'right';
    ctx.fillText(row.value, 1008, rowY);
    ctx.textAlign = 'left';
    rowY += 52;
  }

  const qr = await QRCode.toDataURL(model.qrUrl, { margin: 1, width: 170 });
  const image = new Image();
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error('QR load failed'));
    image.src = qr;
  });
  ctx.drawImage(image, 838, 1170, 170, 170);

  ctx.fillStyle = MUTED;
  ctx.font = `18px ${SANS}`;
  ctx.fillText('扫码打开', 72, 1210);
  ctx.fillStyle = INK;
  ctx.font = `bold 24px ${SERIF}`;
  ctx.fillText('同一测算方案', 72, 1242);
  ctx.fillStyle = MUTED;
  ctx.font = `16px ${SANS}`;
  ctx.fillText('测算结果仅供参考', 72, 1272);

  ctx.fillStyle = '#8a94a3';
  ctx.font = `15px ${SANS}`;
  const disclaimerLines = wrapText(ctx, model.disclaimer, 900);
  disclaimerLines.forEach((line, index) => {
    ctx.fillText(line, 72, 1340 + index * 24);
  });

  return canvas.toDataURL('image/png');
}

export function ShareCard({ result, siteUrl }: { result: CalcResult; siteUrl: string }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function generate() {
    setError(null);
    setLoading(true);
    try {
      setDataUrl(await renderCardToDataUrl(buildCardModel(result, siteUrl)));
    } catch {
      setError('生成失败，请重试。');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void generate();
    // Generate once when the card is opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="w-full">
      {loading && (
        <div className="flex h-64 items-center justify-center rounded-md border border-dashed border-stone-300 bg-white text-sm text-stone-500">
          正在生成…
        </div>
      )}
      {error && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p>{error}</p>
          <button type="button" onClick={generate} className="mt-2 rounded-sm border border-amber-300 px-3 py-1.5 text-xs">
            重试
          </button>
        </div>
      )}
      {dataUrl && !loading && (
        <div className="space-y-3">
          <img
            src={dataUrl}
            alt="养老金测算卡片"
            width={1080}
            height={1440}
            className="mx-auto max-h-[58vh] w-auto max-w-full rounded-xl border border-stone-300 object-contain"
          />
          <a
            href={dataUrl}
            download="pension-card.png"
            onClick={() => track('share_download')}
            className="block rounded-sm bg-[var(--color-vermilion)] px-4 py-2.5 text-center text-sm text-white"
          >
            保存图片
          </a>
        </div>
      )}
    </div>
  );
}
