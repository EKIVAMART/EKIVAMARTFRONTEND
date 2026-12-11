import type { ReferralSummary, CodeValidation } from './ambassador-types';

export const money = (n: number) =>
  new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(n);
export const label = (s: string) =>
  s
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/^./, (c) => c.toUpperCase());
export const date = (s: string) =>
  new Date(s).toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
export const normalizeCode = (s: string) => s.trim().toUpperCase();

export function codeHint(result: CodeValidation) {
  switch (result.state) {
    case 'VALID':
      return result.ambassadorFirstName
        ? 'Referred by ' + result.ambassadorFirstName
        : 'Referral code is valid.';
    case 'OWN_CODE':
      return 'You cannot use your own referral code.';
    case 'ALREADY_USED':
      return 'This referral has already been used.';
    case 'INVALID':
      return 'This code is unavailable. You can edit it or continue signing up.';
  }
}

export function amountValue(value?: number | { amount?: number } | null) {
  return typeof value === 'number' ? value : value?.amount;
}

export function discounts(
  total: number | undefined,
  referral?: ReferralSummary
) {
  const firstOrder = referral?.eligible ? referral.discountTotal : 0;
  return {
    firstOrder,
    other: Math.max(0, Math.round(((total ?? 0) - firstOrder) * 100) / 100),
  };
}

export function parseAmount(text: string) {
  const parsed = Number(text);
  return /^\d+(?:\.\d{1,2})?$/.test(text.trim()) &&
    Number.isSafeInteger(Math.round(parsed * 100))
    ? parsed
    : null;
}

export function withdrawalAmount(
  text: string,
  minimum: number,
  available: number
) {
  const parsed = parseAmount(text);
  return parsed !== null &&
    parsed > 0 &&
    parsed >= minimum &&
    Math.round(parsed * 100) <= Math.round(available * 100)
    ? parsed
    : null;
}

export interface PriceTier {
  maxPrice: number | null;
  additionalPrice: number;
  ambassadorReward: number;
  customerDiscount: number;
}
export function tierError(tiers: PriceTier[]) {
  if (!tiers.length || tiers[tiers.length - 1].maxPrice !== null)
    return 'The last price band must have no upper limit.';
  let previous = -1;
  for (const [index, tier] of tiers.entries()) {
    const error = (reason: string) => 'Band ' + (index + 1) + ' ' + reason;
    const values = [
      tier.additionalPrice,
      tier.ambassadorReward,
      tier.customerDiscount,
    ];
    if (tier.maxPrice !== null) values.push(tier.maxPrice);
    if (
      values.some(
        (n) =>
          !Number.isFinite(n) ||
          n < 0 ||
          Math.abs(Math.round(n * 100) - n * 100) > 1e-6
      )
    )
      return error('needs non-negative amounts with up to two decimals.');
    if (
      tier.maxPrice === null
        ? index !== tiers.length - 1
        : tier.maxPrice <= previous
    )
      return error('must have an increasing upper limit.');
    if (
      Math.round(tier.ambassadorReward * 100) +
        Math.round(tier.customerDiscount * 100) >
      Math.round(tier.additionalPrice * 100)
    )
      return error(
        'has a reward and discount that exceed its additional price.'
      );
    previous = tier.maxPrice ?? previous;
  }
  return null;
}

export function referralMeter(referral?: ReferralSummary) {
  const unlock = referral?.unlock;
  if (!referral?.eligible || !unlock || !(unlock.potentialDiscount > 0)) return null;
  const { threshold, eligibleSubtotal, amountToUnlock, potentialDiscount, unlocked } = unlock;
  const progress = threshold > 0 ? Math.min(1, Math.max(0, eligibleSubtotal / threshold)) : 0;
  return { unlocked, progress: unlocked ? 1 : progress, amountToUnlock, potentialDiscount };
}
