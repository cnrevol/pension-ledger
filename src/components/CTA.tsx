import { COPY } from '../data/copy';

export function CTA() {
  const qrSrc = `${import.meta.env.BASE_URL}qr-placeholder.svg`;

  return (
    <div className="rounded-2xl border border-stone-200 bg-white/70 p-4">
      <p className="text-sm text-stone-600">{COPY.cta}</p>
      <div className="mt-3 flex items-center gap-4">
        <img src={qrSrc} alt="公众号二维码占位图" className="h-24 w-24 rounded-lg border border-stone-200" />
        <p className="text-xs text-stone-400">二维码待替换</p>
      </div>
    </div>
  );
}
