import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import type { CalcResult } from '../core/types';
import { track } from '../lib/analytics';
import { formatAge, formatCurrency, formatWan } from '../lib/format';

export interface CardModel {
  width: number;
  height: number;
  headline: string;
  rows: Array<{ label: string; value: string }>;
  disclaimer: string;
  qrUrl: string;
}

export function buildCardModel(result: CalcResult, siteUrl: string): CardModel {
  return {
    width: 1080,
    height: 1440,
    headline: `${result.region.name} · ${formatCurrency(result.monthly.total)} 元/月`,
    rows: [
      { label: '每月领取', value: `${formatCurrency(result.monthly.total)} 元` },
      { label: '累计领取', value: formatWan(result.cumulative.toLife) },
      { label: '账户领完', value: formatAge(result.breakEven.accountExhaustAge) },
    ],
    disclaimer: '测算结果仅供参考，不构成投资、保险或法律建议。政策以当地社保部门公布为准。',
    qrUrl: siteUrl,
  };
}

export async function renderCardToDataUrl(model: CardModel): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = model.width;
  canvas.height = model.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D not available');

  ctx.fillStyle = '#faf8f2';
  ctx.fillRect(0, 0, model.width, model.height);

  ctx.fillStyle = '#1c1b18';
  ctx.font = 'bold 40px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('养老账本', 80, 130);
  ctx.fillStyle = '#78716c';
  ctx.font = '24px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('养老金测算 · 寿命视角', 80, 176);

  ctx.fillStyle = '#c8452f';
  ctx.fillRect(80, 230, 120, 6);

  ctx.fillStyle = '#1c1b18';
  ctx.font = 'bold 64px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(model.headline, 80, 360);

  let y = 500;
  for (const row of model.rows) {
    ctx.fillStyle = '#78716c';
    ctx.font = '28px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(row.label, 80, y);
    ctx.fillStyle = '#1c1b18';
    ctx.font = 'bold 56px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(row.value, 80, y + 70);
    y += 190;
  }

  const qr = await QRCode.toDataURL(model.qrUrl, { margin: 1, width: 220 });
  const image = new Image();
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error('QR load failed'));
    image.src = qr;
  });
  ctx.drawImage(image, 780, 1110, 220, 220);

  ctx.fillStyle = '#78716c';
  ctx.font = '22px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('扫码打开', 780, 1080);
  ctx.fillStyle = '#1c1b18';
  ctx.font = 'bold 26px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('同一测算方案', 780, 1110);

  ctx.fillStyle = '#a8a29e';
  ctx.font = '20px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(model.disclaimer, 80, 1380);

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
        <div className="flex h-64 items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-white text-sm text-stone-400">
          正在生成…
        </div>
      )}
      {error && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p>{error}</p>
          <button type="button" onClick={generate} className="mt-2 rounded-lg border border-amber-300 px-3 py-1.5 text-xs">
            重试
          </button>
        </div>
      )}
      {dataUrl && !loading && (
        <div className="space-y-3">
          <img
            src={dataUrl}
            alt="养老金测算卡片"
            className="mx-auto max-h-[58vh] w-auto max-w-full rounded-xl border border-stone-200 object-contain"
          />
          <a
            href={dataUrl}
            download="pension-card.png"
            onClick={() => track('share_download')}
            className="block rounded-xl bg-[var(--color-vermilion)] px-4 py-2.5 text-center text-sm text-white"
          >
            保存图片
          </a>
        </div>
      )}
    </div>
  );
}
