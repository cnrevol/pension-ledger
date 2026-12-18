import { COPY } from '../data/copy';

export function CTA() {
  const qrSrc = `${import.meta.env.BASE_URL}wechat-qr.jpg`;

  return (
    <div className="rounded-md border border-stone-300 bg-white p-4">
      <p className="text-sm text-stone-600">{COPY.cta}</p>
      <div className="mt-3 flex items-center gap-4">
        <img
          src={qrSrc}
          alt="养老账本公众号二维码"
          width={128}
          height={128}
          className="h-32 w-32 rounded-sm border border-stone-300 bg-white object-contain"
        />
        <div className="text-xs leading-5 text-stone-500">
          <p>微信扫码关注</p>
          <p>养老账本公众号</p>
        </div>
      </div>
    </div>
  );
}
