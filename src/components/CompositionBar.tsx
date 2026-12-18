import { formatCurrency } from '../lib/format';

export function CompositionBar({ basic, account }: { basic: number; account: number }) {
  const total = basic + account;
  const basicRatio = total > 0 ? basic / total : 0;
  const accountRatio = 1 - basicRatio;
  const basicPercent = Math.round(basicRatio * 100);
  const accountPercent = 100 - basicPercent;

  return (
    <div
      role="img"
      aria-label={`养老金构成：基础 ${basicPercent}%，个人账户 ${accountPercent}%`}
      className="mt-2"
    >
      <div className="flex h-1.5 overflow-hidden rounded-full bg-stone-200">
        <div style={{ width: `${basicRatio * 100}%` }} className="bg-[#1f6f9e]" />
        <div style={{ width: `${accountRatio * 100}%` }} className="bg-[#b5552f]" />
      </div>
      <div className="mt-1 flex flex-wrap justify-between gap-x-3 text-xs text-stone-500">
        <span>基础 {basicPercent}%　{formatCurrency(basic)} 元</span>
        <span>个人账户 {accountPercent}%　{formatCurrency(account)} 元</span>
      </div>
    </div>
  );
}
