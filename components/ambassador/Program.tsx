'use client';
import { useState } from 'react';
import { ambassadorApi } from '@/lib/api-ambassador';
import { money } from '@/lib/referrals';
import { useResource } from './shared';

export function Program() {
  return (
    <div className="am-stack">
      <p>
        Share your referral link with new shoppers. When they sign up by email
        with your code, they can unlock a one-time discount. You earn on eligible items
        in each order through the order that uses the discount.
      </p>
      <DiscountRates />
    </div>
  );
}

export function DiscountRates() {
  const [open, setOpen] = useState(false);
  const program = useResource(ambassadorApi.program, open);
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Current discount rates</summary>
      {program.loading && (
        <p className="am-muted" role="status">
          Loading rates…
        </p>
      )}
      {program.error && (
        <div className="am-rate-feedback">
          <span role="status">
            Live discount rates are currently unavailable.
          </span>
          <button type="button" className="am-link" onClick={program.reload}>
            Try again
          </button>
        </div>
      )}
      {program.value && (
        <>
          <p>
            {program.value.oneTimePerCustomer
              ? 'Each shopper can use the discount once. It applies to all eligible items in that order.'
              : 'The discount follows the current program terms.'}
          </p>
          {typeof program.value.unlockThreshold === 'number' && (
            <p>{program.value.unlockThreshold === 0
              ? 'Eligible items qualify with no minimum spend.'
              : `Spend ${money(program.value.unlockThreshold)} on eligible items to unlock the discount. Delivery does not count.`}</p>
          )}
          {program.value.tiers.length ? (
            <dl>
              {program.value.tiers.map((tier, i, tiers) => (
                <div className="am-row" key={tier.upToPrice ?? 'last'}>
                  <dt>
                    {tier.upToPrice === null
                      ? i
                        ? 'Above ' + money(tiers[i - 1].upToPrice ?? 0)
                        : 'All prices'
                      : (i
                          ? 'Above ' +
                            money(tiers[i - 1].upToPrice ?? 0) +
                            ' and up to '
                          : 'Up to ') + money(tier.upToPrice)}
                  </dt>
                  <dd>{tier.customerDiscount > 0 ? money(tier.customerDiscount) + ' off per unit' : 'No discount'}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="am-muted">There are no current discount rates.</p>
          )}
        </>
      )}
    </details>
  );
}
