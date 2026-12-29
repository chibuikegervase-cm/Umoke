import type { CurrencyCode, GameSettings } from '../types/game';

export const DEFAULT_EXCHANGE_RATES: Record<CurrencyCode, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  NGN: 1580,
  JPY: 154,
  SAR: 3.75,
};

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; name: string; decimals: number }> = {
  USD: { symbol: '$', name: 'US Dollar', decimals: 0 },
  EUR: { symbol: '€', name: 'Euro', decimals: 0 },
  GBP: { symbol: '£', name: 'British Pound', decimals: 0 },
  NGN: { symbol: '₦', name: 'Nigerian Naira', decimals: 0 },
  JPY: { symbol: '¥', name: 'Japanese Yen', decimals: 0 },
  SAR: { symbol: 'SAR ', name: 'Saudi Riyal', decimals: 0 },
};

export function formatMoney(
  usdAmount: number,
  currency: CurrencyCode,
  rates: Record<CurrencyCode, number> = DEFAULT_EXCHANGE_RATES,
  compact = true
): string {
  const rate = rates[currency] ?? DEFAULT_EXCHANGE_RATES[currency] ?? 1;
  const converted = usdAmount * rate;
  const meta = CURRENCY_META[currency];
  const sign = converted < 0 ? '-' : '';
  const abs = Math.abs(converted);

  if (compact) {
    if (abs >= 1_000_000_000_000) return `${sign}${meta.symbol}${(abs / 1_000_000_000_000).toFixed(2)}T`;
    if (abs >= 1_000_000_000) return `${sign}${meta.symbol}${(abs / 1_000_000_000).toFixed(2)}B`;
    if (abs >= 1_000_000) return `${sign}${meta.symbol}${(abs / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `${sign}${meta.symbol}${(abs / 1_000).toFixed(0)}K`;
  }
  return `${sign}${meta.symbol}${Math.round(abs).toLocaleString('en-US')}`;
}

export function isBlockbusterUsd(usdAmount: number, settings: Pick<GameSettings, 'blockbusterThresholdUsd'>): boolean {
  return usdAmount >= (settings.blockbusterThresholdUsd || 50_000_000);
}
