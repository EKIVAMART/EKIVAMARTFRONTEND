'use client';
import { useCallback, useState } from 'react';
import { ambassadorApi } from '@/lib/api-ambassador';
import { date, label, money } from '@/lib/referrals';
import {
  ArrowDownToLine,
  ArrowUpRight,
  CircleDollarSign,
  Copy,
  LayoutGrid,
  Link2,
  Users,
  WalletCards,
} from 'lucide-react';
import type { Ambassador, AmbassadorOverview } from '@/lib/ambassador-types';
import { Feedback, Filter, Pager, Panel, Status, useResource } from './shared';
import { Wallet } from './Wallet';

const tabs = ['Overview', 'Referrals', 'Earnings', 'Withdrawals'] as const;

function Activity({ earnings }: { earnings: boolean }) {
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('');
  const referrals = useResource(
    useCallback(() => ambassadorApi.referrals(page, filter), [page, filter]),
    !earnings
  );
  const ledger = useResource(
    useCallback(() => ambassadorApi.earnings(page, filter), [page, filter]),
    earnings
  );
  const source = earnings ? ledger : referrals;
  return (
    <Panel title={earnings ? 'Earnings statement' : 'Your referrals'}>
      <div className="am-stack">
        <Filter
          title={earnings ? 'Entry type' : 'Referral status'}
          value={filter}
          onChange={(s) => {
            setFilter(s);
            setPage(1);
          }}
          options={
            earnings
              ? ['REFERRAL_BONUS', 'WITHDRAWAL', 'REVERSAL', 'CHARGEBACK']
              : ['REGISTERED', 'REWARDED']
          }
        />
        <Feedback resource={source} />
        {source.value?.items.length === 0 && (
          <p className="am-muted">No matching entries.</p>
        )}
        {source.value && source.value.items.length > 0 && (
          <div className="am-directory-scroll">
            <table className="am-directory am-activity-table">
              <thead>
                <tr>
                  {(earnings
                    ? ['Entry', 'Status', 'Amount', 'Balance after']
                    : ['Shopper', 'Registered', 'Status', 'Reward']
                  ).map((title) => (
                    <th key={title} scope="col">
                      {title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {earnings
                  ? ledger.value?.items.map((row) => (
                      <tr key={row.id}>
                        <td data-label="Entry">
                          <strong>{label(row.type)}</strong>
                          <small>
                            {date(row.createdAt)}
                            {row.orderNumber && ' · ' + row.orderNumber}
                          </small>
                        </td>
                        <td data-label="Status">
                          <Status value={row.status} />
                        </td>
                        <td data-label="Amount">
                          <strong
                            className={
                              row.direction === 'CREDIT'
                                ? 'am-credit'
                                : undefined
                            }
                          >
                            {row.direction === 'DEBIT' ? '−' : '+'}
                            {money(row.amount)}
                          </strong>
                        </td>
                        <td data-label="Balance after">
                          {money(row.balanceAfter)}
                        </td>
                      </tr>
                    ))
                  : referrals.value?.items.map((row) => (
                      <tr key={row.id}>
                        <td data-label="Shopper">
                          <strong>{row.referredPerson.displayName}</strong>
                        </td>
                        <td data-label="Registered">
                          {date(row.registeredAt)}
                        </td>
                        <td data-label="Status">
                          <Status value={row.status} />
                          {row.rewardedAt && (
                            <small>{date(row.rewardedAt)}</small>
                          )}
                        </td>
                        <td data-label="Reward">
                          {row.rewardAmount !== null
                            ? money(row.rewardAmount)
                            : '—'}
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
        )}
        {source.value && <Pager data={source.value} onPage={setPage} />}
      </div>
    </Panel>
  );
}

function Share({ profile }: { profile: Ambassador }) {
  const [message, setMessage] = useState('');
  const link = profile.referralLink;
  const code = profile.referralCode;
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setMessage('Copied to clipboard.');
    } catch {
      setMessage('Select the link or code below and copy it.');
    }
  }
  return (
    <section className="am-invite">
      <div className="am-section-heading">
        <span className="am-symbol">
          <Link2 size={20} />
        </span>
        <h2>Your referral link</h2>
      </div>
      {code && (
        <div className="am-code-line">
          <div>
            <span>Referral code</span>
            <strong>{code}</strong>
          </div>
          <button
            className="am-icon-button"
            aria-label="Copy code"
            onClick={() => void copy(code)}
          >
            <Copy size={17} />
          </button>
        </div>
      )}
      {link && (
        <div className="am-link-line">
          <p className="am-share">{link}</p>
          <button className="am-link" onClick={() => void copy(link)}>
            Copy link
          </button>
        </div>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}

const tabIcons = [LayoutGrid, Users, CircleDollarSign, WalletCards];

function ReferralOverview({ stats }: { stats: AmbassadorOverview }) {
  const rewarded = stats.totalReferrals
    ? Math.min(
        100,
        Math.max(0, (100 * stats.rewardedCustomers) / stats.totalReferrals)
      )
    : 0;
  return (
    <section className="am-panel am-performance">
      <h2>Referral activity</h2>
      <div className="am-performance-body">
        <div
          className="am-ring"
          style={{
            background: `conic-gradient(#216449 ${rewarded}%, #e1ebdb 0)`,
          }}
        >
          <div>
            <strong>{stats.totalReferrals}</strong>
            <span>Total referrals</span>
          </div>
        </div>
        <dl className="am-legend">
          <div>
            <dt>
              <i />
              Rewarded shoppers
            </dt>
            <dd>{stats.rewardedCustomers}</dd>
          </div>
          <div>
            <dt>
              <i />
              Registered shoppers
            </dt>
            <dd>{stats.registeredCustomers}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

export function Dashboard({
  initial,
  refreshApplication,
}: {
  initial: Ambassador;
  refreshApplication: () => void;
}) {
  const profile = useResource(ambassadorApi.profile);
  const overview = useResource(ambassadorApi.overview);
  const [tab, setTab] = useState<(typeof tabs)[number]>('Overview');
  const person = profile.value ?? initial;
  const active =
    person.status === 'APPROVED' && profile.value?.status === 'APPROVED';
  return (
    <>
      <header className="am-account-head">
        <div>
          <p className="am-kicker">Ambassador Program</p>
          <h1>Ambassador dashboard</h1>
          <p className="am-identity">
            {person.firstName} {person.lastName}
            {person.ambassadorId && <span>{person.ambassadorId}</span>}
          </p>
        </div>
        <Status value={person.status} />
      </header>
      {person.status === 'SUSPENDED' && (
        <p className="am-notice">
          Your account is suspended. You can still view your activity.{' '}
          {person.suspensionReason}
        </p>
      )}
      <Feedback resource={profile} />
      <nav className="am-member-nav" aria-label="Ambassador dashboard sections">
        {tabs.map((t, i) => {
          const Icon = tabIcons[i];
          return (
            <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
              <Icon size={17} />
              {t}
            </button>
          );
        })}
      </nav>
      {tab === 'Overview' && (
        <>
          <Feedback resource={overview} />
          <div className="am-overview">
            {overview.value && (
              <section className="am-balance">
                <div className="am-wallet-title">
                  <WalletCards size={21} />
                  <h2>Ambassador wallet</h2>
                </div>
                <div>
                  <p>Available to withdraw</p>
                  <strong className="am-balance-amount">
                    {money(overview.value.availableBalance)}
                  </strong>
                </div>
                <button onClick={() => setTab('Withdrawals')}>
                  View withdrawals <ArrowUpRight size={16} />
                </button>
              </section>
            )}
            {active && (person.referralCode || person.referralLink) && (
              <Share profile={person} />
            )}
            {overview.value && (
              <>
                <ReferralOverview stats={overview.value} />
                <p className="am-info">
                  Earn on each referred shopper’s orders through the order that uses their discount.
                  Later orders earn nothing. Some low-priced items earn no reward. All rewards for an
                  order stay pending together until the entire order’s return window closes.
                </p>
                <section className="am-panel am-statement">
                  <div className="am-section-heading">
                    <h2>Earnings statement</h2>
                    <button
                      aria-label="View earnings statement"
                      className="am-icon-button"
                      onClick={() => setTab('Earnings')}
                    >
                      <ArrowUpRight size={18} />
                    </button>
                  </div>
                  <dl className="am-money-list">
                    <div>
                      <dt>
                        <CircleDollarSign size={16} />
                        Lifetime approved earnings
                      </dt>
                      <dd>{money(overview.value.approvedEarnings)}</dd>
                    </div>
                    <div>
                      <dt>
                        <WalletCards size={16} />
                        Pending earnings
                      </dt>
                      <dd>{money(overview.value.pendingEarnings)}</dd>
                    </div>
                    <div>
                      <dt>
                        <ArrowDownToLine size={16} />
                        Paid out
                      </dt>
                      <dd>{money(overview.value.withdrawnTotal)}</dd>
                    </div>
                  </dl>
                </section>
              </>
            )}
          </div>
        </>
      )}
      {(tab === 'Referrals' || tab === 'Earnings') && (
        <Activity key={tab} earnings={tab === 'Earnings'} />
      )}
      {tab === 'Withdrawals' && (
        <Wallet
          writable={active}
          onChange={overview.reload}
          refreshAccess={refreshApplication}
        />
      )}
    </>
  );
}
