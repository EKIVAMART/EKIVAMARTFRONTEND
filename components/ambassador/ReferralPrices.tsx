import type { ReferralLine, ReferralSummary } from '@/lib/ambassador-types';
import { amountValue, discounts, money, referralMeter } from '@/lib/referrals';

export function UnitPrice({
  line,
  fallback,
}: {
  line: ReferralLine & { unitPrice?: number | { amount?: number } };
  fallback?: number;
}) {
  const amount = amountValue(line.unitPrice) ?? fallback;
  return (
    <span className="inline-flex flex-wrap items-baseline gap-1.5">
      {(line.referralDiscount ?? 0) > 0 &&
        line.listedUnitPrice !== undefined && (
          <del className="font-normal text-stone-500">
            {money(line.listedUnitPrice)}
          </del>
        )}
      <span>{amount === undefined ? '—' : money(amount)}</span>
    </span>
  );
}
export function DiscountRows({
  total,
  referral,
}: {
  total?: number | { amount?: number };
  referral?: ReferralSummary;
}) {
  const { firstOrder, other } = discounts(amountValue(total), referral);
  return (
    <>
      {firstOrder > 0 && (
        <div className="flex justify-between gap-3 text-sm font-semibold text-emerald-800">
          <span>Referral discount</span>
          <span>−{money(firstOrder)}</span>
        </div>
      )}
      {other > 0 && (
        <div className="flex justify-between gap-3 text-sm text-emerald-800">
          <span>Other discounts</span>
          <span>−{money(other)}</span>
        </div>
      )}
    </>
  );
}

export function ReferralMeter({ referral }: { referral?: ReferralSummary }) {
  const meter = referralMeter(referral);
  if (!meter) return null;
  const savings = money(meter.potentialDiscount);
  return (
    <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950">
      {meter.unlocked ? (
        <strong>Referral Bonanza Unlocked: −{savings}</strong>
      ) : (
        <>
          <p>You have <strong>{savings}</strong> in referral savings waiting. Add{' '}
            <strong>{money(meter.amountToUnlock)}</strong> more in eligible items to unlock it.</p>
          <progress aria-label="Referral savings progress" className="mt-2 block h-2 w-full accent-emerald-700"
            value={meter.progress} max={1} />
        </>
      )}
    </div>
  );
}
