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
        with your code, eligible items receive a discount at checkout. Your
        reward becomes payable after delivery and the return window.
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
              ? 'The discount applies to each eligible unit on the shopper’s first qualifying order.'
              : 'The discount follows the current programme terms.'}
          </p>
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
                  <dd>{money(tier.customerDiscount)} off per unit</dd>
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
