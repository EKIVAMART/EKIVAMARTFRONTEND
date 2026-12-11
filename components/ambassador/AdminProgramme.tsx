'use client';
import { Fragment, useCallback, useRef, useState } from 'react';
import {
  adminReferralPaths,
  staffApi,
  type AdminRow,
  type Query,
} from '@/lib/api-ambassador';
import { label, money, date } from '@/lib/referrals';
import {
  errorText,
  Feedback,
  Filter,
  Pager,
  Panel,
  Status,
  useResource,
} from './shared';
import {
  BookOpen,
  CircleDollarSign,
  ClipboardList,
  FileClock,
  Flag,
  Layers,
  LineChart,
  ListChecks,
  ReceiptText,
  Users,
  WalletCards,
} from 'lucide-react';
import { TierEditor } from './TierEditor';
import './ambassador.css';

type List = keyof typeof adminReferralPaths;
type Section = List | 'Price bands' | 'Reports';
const navigation = [
  {
    title: 'People',
    links: [
      ['Applications', ClipboardList],
      ['Ambassadors', Users],
      ['Referrals', ListChecks],
    ],
  },
  {
    title: 'Finance',
    links: [
      ['Rewards', CircleDollarSign],
      ['Transactions', ReceiptText],
      ['Withdrawals', WalletCards],
    ],
  },
  {
    title: 'Oversight',
    links: [
      ['Flagged activity', Flag],
      ['Price bands', Layers],
      ['Price history', FileClock],
      ['Reports', LineChart],
    ],
  },
] as const;
const stageOptions: Partial<Record<List, string[]>> = {
  Applications: ['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'],
  Ambassadors: ['APPROVED', 'SUSPENDED', 'PENDING', 'REJECTED'],
  Referrals: ['REGISTERED', 'REWARDED'],
  Rewards: ['PENDING', 'PAYABLE', 'REVERSED'],
  Withdrawals: ['PENDING', 'APPROVED', 'PAID', 'REJECTED', 'FAILED'],
  Transactions: ['REFERRAL_BONUS', 'WITHDRAWAL', 'REVERSAL', 'CHARGEBACK'],
};
const filters: Partial<Record<List, string[]>> = {
  Applications: ['search', 'state'],
  Ambassadors: ['search', 'state', 'institution'],
  Referrals: ['ambassadorId', 'from', 'to'],
  Rewards: ['ambassadorId', 'orderNumber', 'from', 'to'],
  Transactions: ['from', 'to'],
};
const titles: Record<string, string> = {
  ambassadorId: 'Ambassador ID',
  referralIds: 'Referral IDs',
  search: 'Name, email or code',
  from: 'From',
  to: 'To',
  providerReference: 'Transfer reference',
};
const fieldName = (k: string) =>
  titles[k] || label(k.replace(/([a-z])([A-Z])/g, '$1 $2'));
const amountFields = new Set([
  'amount',
  'balanceAfter',
  'availableBalance',
  'approvedEarnings',
  'pendingEarnings',
  'withdrawnTotal',
  'additionalPrice',
  'customerDiscount',
  'ambassadorReward',
  'rewardAmount',
  'unlockThreshold',
  'maxPrice',
]);
function RecordFields({ row }: { row: AdminRow }) {
  const visible = Object.entries(row).filter(
    ([key, value]) =>
      value != null &&
      value !== '' &&
      !['id', 'userId', 'currency', 'accountNumber'].includes(key)
  );
  return (
    <dl className="am-record">
      {visible.map(([key, value]) => (
        <div key={key}>
          <dt>{key === 'unlockThreshold' ? 'Unlock amount' : fieldName(key)}</dt>
          <dd>
            {key === 'status' && typeof value === 'string' ? (
              <Status value={value} />
            ) : Array.isArray(value) ? (
              <ul>
                {value.map((v, i) => (
                  <li key={i}>
                    {v && typeof v === 'object' ? (
                      <RecordFields row={v as AdminRow} />
                    ) : (
                      String(v)
                    )}
                  </li>
                ))}
              </ul>
            ) : typeof value === 'object' ? (
              <RecordFields row={value as AdminRow} />
            ) : amountFields.has(key) && typeof value === 'number' ? (
              money(value)
            ) : typeof value === 'string' &&
              /^\d{4}-\d{2}-\d{2}T/.test(value) ? (
              date(value)
            ) : typeof value === 'string' &&
              /^[A-Z][A-Z_]+$/.test(value) &&
              !key.toLowerCase().includes('code') ? (
              label(value)
            ) : (
              String(value)
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
function Detail({ id }: { id: string }) {
  const detail = useResource(useCallback(() => staffApi.ambassador(id), [id]));
  return (
    <div className="am-info w-full">
      <Feedback resource={detail} />
      {detail.value && <RecordFields row={detail.value} />}
    </div>
  );
}
const actionNames: Record<string, string> = {
  approve: 'Approve',
  reject: 'Reject',
  suspend: 'Suspend',
  reactivate: 'Reactivate',
  'mark-paid': 'Mark paid',
};
function availableActions(section: List, status: unknown) {
  if (section === 'Withdrawals')
    return status === 'PENDING'
      ? ['approve', 'reject']
      : status === 'APPROVED'
        ? ['mark-paid', 'reject']
        : [];
  if (section === 'Applications' || section === 'Ambassadors')
    return status === 'PENDING'
      ? ['approve', 'reject']
      : status === 'APPROVED'
        ? ['suspend']
        : status === 'SUSPENDED'
          ? ['reactivate']
          : [];
  return [];
}

function StaffList({ section }: { section: List }) {
  const [params, setParams] = useState<Query>({});
  const [page, setPage] = useState(1);
  const [choice, setChoice] = useState('');
  const [selected, setSelected] = useState<{
    id: string;
    action: string;
    target: string;
  }>();
  const [detail, setDetail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const directory = section === 'Applications' || section === 'Ambassadors';
  const allowedFilters = filters[section] ?? [];
  const resource = useResource(
    useCallback(
      () => staffApi.list(section, { ...params, page, limit: 20 }),
      [section, params, page]
    )
  );
  function filter(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const next: Query = {};
    for (const k of allowedFilters) {
      const v = String(values.get(k) ?? '').trim();
      if (v) next[k] = v;
    }
    if (next.from && next.to && next.from > next.to) {
      setError('The end date must be on or after the start date.');
      return;
    }
    if (choice) next[section === 'Transactions' ? 'type' : 'status'] = choice;
    setPage(1);
    setParams(next);
    setDetail('');
    setSelected(undefined);
    setError('');
  }
  async function confirm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || lock.current) return;
    const input = String(
      new FormData(event.currentTarget).get('note') ?? ''
    ).trim();
    const needsReason = ['reject', 'suspend'].includes(selected.action);
    if ((needsReason || selected.action === 'mark-paid') && !input) {
      setError('Enter the required details.');
      return;
    }
    const body: Record<string, string> | undefined = needsReason
      ? { reason: input }
      : selected.action === 'mark-paid'
        ? { providerReference: input }
        : undefined;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await staffApi.action(
        section === 'Withdrawals',
        selected.id,
        selected.action,
        body
      );
      setMessage('The record was updated.');
      setSelected(undefined);
      setDetail('');
      resource.reload();
    } catch (e) {
      setError(errorText(e));
      setSelected(undefined);
      setDetail('');
      resource.reload();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function actionsFor(id: string, target: string, status: unknown) {
    return availableActions(section, status).map((action) => (
      <button
        key={action}
        className="am-secondary"
        disabled={busy}
        onClick={() => {
          setSelected({ id, action, target });
          setMessage('');
          setError('');
        }}
      >
        {actionNames[action]}
      </button>
    ));
  }
  return (
    <Panel title={section}>
      <div className="am-stack">
        {(allowedFilters.length > 0 || stageOptions[section]) && (
          <form className="am-filter-bar" onSubmit={filter}>
            <div className="am-grid">
              {stageOptions[section] && (
                <Filter
                  title={section === 'Transactions' ? 'Entry type' : 'Status'}
                  options={stageOptions[section]}
                  value={choice}
                  onChange={setChoice}
                />
              )}
              {allowedFilters.map((k) => (
                <label className="am-field" key={k}>
                  {fieldName(k)}
                  <input
                    type={k === 'from' || k === 'to' ? 'date' : 'search'}
                    name={k}
                  />
                </label>
              ))}
            </div>
            <div>
              <button className="am-secondary">Apply filters</button>
            </div>
          </form>
        )}
        {message && (
          <p role="status" className="am-info">
            {message}
          </p>
        )}
        {error && (
          <p role="alert" className="am-notice">
            {error}
          </p>
        )}
        {selected && (
          <form
            onSubmit={confirm}
            className="am-info am-stack"
            aria-label="Confirm action"
          >
            <strong>
              {actionNames[selected.action]} {selected.target}?
            </strong>
            {['reject', 'suspend', 'mark-paid'].includes(selected.action) && (
              <label className="am-field">
                {selected.action === 'mark-paid'
                  ? 'Transfer reference'
                  : 'Reason'}
                <input autoFocus required name="note" key={selected.action} />
              </label>
            )}
            <div className="am-actions">
              <button className="am-primary" disabled={busy}>
                Confirm {actionNames[selected.action].toLowerCase()}
              </button>
              <button
                type="button"
                disabled={busy}
                className="am-secondary"
                onClick={() => setSelected(undefined)}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
        <Feedback resource={resource} />
        {resource.value && (
          <>
            {resource.value.items.length === 0 && <p>No matching records.</p>}
            {resource.value.items.length > 0 && (
              <>
                <p className="am-result-count">
                  {resource.value.total}{' '}
                  {resource.value.total === 1 ? 'record' : 'records'}
                </p>
                {directory ? (
                  <div className="am-directory-scroll">
                    <table className="am-directory">
                      <thead>
                        <tr>
                          <th scope="col">Name</th>
                          <th scope="col">Location</th>
                          <th scope="col">Status</th>
                          <th scope="col">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {resource.value.items.map((row, index) => {
                          const id = typeof row.id === 'string' ? row.id : '';
                          const target =
                            [row.firstName, row.lastName]
                              .filter(Boolean)
                              .join(' ') || String(row.ambassadorId ?? id);
                          const secondary =
                            section === 'Ambassadors'
                              ? row.ambassadorId
                              : (row.institutionName ?? row.email);
                          return (
                            <Fragment key={id || index}>
                              <tr>
                                <td>
                                  <div className="am-person">
                                    <span
                                      className="am-initials"
                                      aria-hidden="true"
                                    >
                                      {target
                                        .split(' ')
                                        .slice(0, 2)
                                        .map((part) => part[0])
                                        .join('')}
                                    </span>
                                    <div>
                                      <strong>{target}</strong>
                                      {secondary != null && (
                                        <small>{String(secondary)}</small>
                                      )}
                                    </div>
                                  </div>
                                </td>
                                <td>
                                  {[row.city, row.state]
                                    .filter(Boolean)
                                    .join(', ') || '—'}
                                </td>
                                <td>
                                  {typeof row.status === 'string' && (
                                    <Status value={row.status} />
                                  )}
                                </td>
                                <td>
                                  {id && (
                                    <div className="am-row-actions">
                                      <button
                                        className="am-link"
                                        onClick={() =>
                                          setDetail(detail === id ? '' : id)
                                        }
                                      >
                                        {detail === id
                                          ? 'Hide details'
                                          : 'View ambassador'}
                                      </button>
                                      {actionsFor(id, target, row.status)}
                                    </div>
                                  )}
                                </td>
                              </tr>
                              {detail === id && id && (
                                <tr>
                                  <td colSpan={4}>
                                    <Detail id={id} />
                                  </td>
                                </tr>
                              )}
                            </Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <ul className="am-list am-ledger">
                    {resource.value.items.map((row, index) => {
                      const id = typeof row.id === 'string' ? row.id : '';
                      const target =
                        typeof row.amount === 'number'
                          ? money(row.amount)
                          : String(row.ambassadorId ?? id);
                      return (
                        <li className="am-row" key={id || index}>
                          <RecordFields row={row} />
                          {id && (
                            <div className="am-row-actions">
                              {' '}
                              {actionsFor(id, target, row.status)}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            )}
            {Number.isFinite(resource.value.total) && (
              <Pager
                data={resource.value}
                onPage={(n) => {
                  setPage(n);
                  setSelected(undefined);
                  setDetail('');
                }}
              />
            )}
          </>
        )}
      </div>
    </Panel>
  );
}
function Reports() {
  const [period, setPeriod] = useState('weekly');
  const [from, setFrom] = useState(() =>
    new Date().toLocaleDateString('en-CA')
  );
  const report = useResource(
    useCallback(() => staffApi.report(period, from), [period, from]),
    Boolean(from)
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function download() {
    setBusy(true);
    setError('');
    try {
      const blob = await staffApi.csv(period, from);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'referrals-' + period + '-' + from + '.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel title="Program reports">
      <div className="am-stack">
        <div className="am-grid">
          <label className="am-field">
            Period
            <select
              aria-label="Period"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            >
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </label>
          <label className="am-field">
            Period starting
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
        </div>
        <Feedback resource={report} />
        {report.value && (
          <>
            <div className="am-report-totals">
              <RecordFields row={report.value} />
            </div>
            <div>
              <button
                disabled={busy}
                className="am-secondary"
                onClick={download}
              >
                Download CSV
              </button>
            </div>
          </>
        )}
        {error && (
          <p className="am-notice" role="alert">
            {error}
          </p>
        )}
      </div>
    </Panel>
  );
}

export default function AdminProgramme() {
  const [tab, setTab] = useState<Section>('Applications');
  return (
    <div className="am am-admin">
      <div className="am-wrap">
        <header className="am-staff-header">
          <div className="am-staff-mark">
            <BookOpen size={21} />
          </div>
          <div>
            <p className="am-kicker">Program administration</p>
            <h1>Ambassador Program</h1>
          </div>
        </header>
        <div className="am-staff-layout">
          <nav className="am-rail" aria-label="Program administration">
            {navigation.map((group) => (
              <div key={group.title}>
                <p>{group.title}</p>
                {group.links.map(([section, Icon]) => (
                  <button
                    key={section}
                    aria-pressed={section === tab}
                    onClick={() => setTab(section)}
                  >
                    <Icon size={16} />
                    {section}
                  </button>
                ))}
              </div>
            ))}
          </nav>
          <label className="am-mobile-section am-field">
            Program section
            <select
              value={tab}
              onChange={(event) => setTab(event.target.value as Section)}
            >
              {navigation.map((group) => (
                <optgroup label={group.title} key={group.title}>
                  {group.links.map(([section]) => (
                    <option key={section}>{section}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <div className="am-worklist">
            {tab === 'Reports' ? (
              <Reports />
            ) : tab === 'Price bands' ? (
              <TierEditor />
            ) : (
              <StaffList key={tab} section={tab} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
