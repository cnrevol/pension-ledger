const currency = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 });

export function formatCurrency(value: number): string {
  return currency.format(value);
}

export function formatWan(value: number): string {
  return `${(value / 10000).toFixed(1)} 万`;
}

export function formatAge(years: number): string {
  const whole = Math.floor(years + 1e-9);
  const months = Math.round((years - whole) * 12);
  if (months === 12) return `${whole + 1} 岁`;
  return months === 0 ? `${whole} 岁` : `${whole} 岁 ${months} 个月`;
}
