import { COPY } from '../data/copy';

export function CTA() {
  const qrSrc = `${import.meta.env.BASE_URL}qr-placeholder.svg`;

  return (
    <div className="rounded-md border border-stone-300 bg-white p-4">
      <p className="text-sm text-stone-600">{COPY.cta}</p>
      <div className="mt-3 flex items-center gap-4">
        <img src={qrSrc} alt="公众号二维码占位图" width={96} height={96} className="h-24 w-24 rounded-sm border border-stone-300" />
        <p className="text-xs text-stone-500">二维码待替换</p>
      </div>
    </div>
  );
}
