export type EventName =
  | 'calc_complete'
  | 'param_change'
  | 'region_switch'
  | 'share_open'
  | 'share_download'
  | 'cta_click'
  | 'method_open';

export function track(name: EventName, props: Record<string, string | number> = {}): void {
  if (typeof window === 'undefined') return;
  const provider = (window as unknown as { _hmt?: unknown[] })._hmt;
  if (Array.isArray(provider)) {
    provider.push(['_trackEvent', name, JSON.stringify(props)]);
  }
}
