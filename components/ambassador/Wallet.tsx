'use client';
import { useCallback, useRef, useState } from 'react';
import { ambassadorApi } from '@/lib/api-ambassador';
import { NIGERIAN_BANKS } from '@/lib/nigerian-banks';
import { date, money, withdrawalAmount } from '@/lib/referrals';
import {
  errorText,
  Feedback,
  Filter,
  Pager,
  Panel,
  Status,
  useResource,
} from './shared';

async function loadWallet() {
  const [account, settings, overview, pending, approved] = await Promise.all([
    ambassadorApi.account(),
    ambassadorApi.settings(),
    ambassadorApi.overview(),
    ambassadorApi.withdrawals(1, 'PENDING', 1),
    ambassadorApi.withdrawals(1, 'APPROVED', 1),
  ]);
  return {
    account,
    minimum: settings.minimumWithdrawal,
    balance: overview.availableBalance,
    open: pending.items[0] ?? approved.items[0],
  };
}
export function Wallet({
  writable,
  onChange,
  refreshAccess,
}: {
  writable: boolean;
  onChange: () => void;
  refreshAccess: () => void;
}) {
  const wallet = useResource(loadWallet);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('');
  const history = useResource(
    useCallback(() => ambassadorApi.withdrawals(page, filter), [page, filter])
  );
  const [editing, setEditing] = useState(false);
  const [bank, setBank] = useState('');
  const [other, setOther] = useState('');
  const [number, setNumber] = useState('');
  const [resolved, setResolved] = useState('');
  const [text, setText] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const data = wallet.value;
  const open = data?.open;
  const max =
    (data?.balance ?? 0) + (open?.status === 'PENDING' ? open.amount : 0);
  const amount = data ? withdrawalAmount(text, data.minimum, max) : null;
  const bankCode = bank === 'other' ? other.trim() : bank;
  function refresh() {
    wallet.reload();
    history.reload();
    onChange();
  }
  async function mutate(fn: () => Promise<void>) {
    if (lock.current || !writable) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await fn();
    } catch (e) {
      setError(errorText(e));
      setConfirm(false);
      refresh();
      if (
        e &&
        typeof e === 'object' &&
        'statusCode' in e &&
        e.statusCode === 403
      )
        refreshAccess();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function saveBank(event: React.FormEvent) {
    event.preventDefault();
    if (!/^\d{2,10}$/.test(bankCode) || !/^\d{10}$/.test(number)) {
      setError('Select a bank and enter a 10-digit account number.');
      return;
    }
    void mutate(async () => {
      const result = await ambassadorApi.saveAccount(bankCode, number);
      setResolved(result.accountName);
      setEditing(false);
      setNumber('');
      setBank('');
      setOther('');
      setConfirm(false);
      wallet.reload();
    });
  }
  function withdraw() {
    if (!data?.account || !amount || open?.status === 'APPROVED') return;
    void mutate(async () => {
      await ambassadorApi.withdraw(amount, open?.id);
      setMessage(
        open
          ? 'Withdrawal amount updated.'
          : 'Withdrawal requested. The amount is now held.'
      );
      setConfirm(false);
      setText('');
      setPage(1);
      refresh();
    });
  }
  return (
    <div className="am-wallet-grid">
      <Panel title="Payouts and withdrawals">
        <div className="am-stack">
          <Feedback resource={wallet} />
          {error && (
            <p className="am-notice" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p role="status" className="am-info">
              {message}
            </p>
          )}
          {data && (
            <>
              <dl className="am-stats">
                <div>
                  <dt>Available balance</dt>
                  <dd>{money(data.balance)}</dd>
                </div>
                <div>
                  <dt>Minimum withdrawal</dt>
                  <dd>{money(data.minimum)}</dd>
                </div>
              </dl>
              {data.account && (
                <p>
                  <strong>{data.account.accountName}</strong>
                  <br />
                  {data.account.bankName} · {data.account.accountNumberMasked}
                </p>
              )}
              {resolved && (
                <div className="am-info">
                  <p>
                    Verified account holder <strong>{resolved}</strong>
                  </p>
                  <button
                    className="am-link"
                    onClick={() => {
                      setResolved('');
                      setMessage('Payout account confirmed.');
                    }}
                  >
                    Confirm account name
                  </button>
                </div>
              )}
              {writable &&
                (editing || !data.account ? (
                  <form className="am-stack" onSubmit={saveBank}>
                    <div className="am-grid">
                      <label className="am-field">
                        Bank
                        <select
                          aria-label="Bank"
                          required
                          value={bank}
                          onChange={(e) => setBank(e.target.value)}
                        >
                          <option value="">Select your bank</option>
                          {NIGERIAN_BANKS.map((b) => (
                            <option key={b.id} value={b.code}>
                              {b.name}
                            </option>
                          ))}
                          <option value="other">Enter another bank code</option>
                        </select>
                      </label>
                      {bank === 'other' && (
                        <label className="am-field">
                          Bank code
                          <input
                            inputMode="numeric"
                            required
                            value={other}
                            onChange={(e) => setOther(e.target.value)}
                          />
                        </label>
                      )}
                      <label className="am-field">
                        Account number
                        <input
                          inputMode="numeric"
                          required
                          pattern="[0-9]{10}"
                          maxLength={10}
                          value={number}
                          onChange={(e) => setNumber(e.target.value)}
                        />
                      </label>
                    </div>
                    <div className="am-actions">
                      <button className="am-primary" disabled={busy}>
                        Verify payout account
                      </button>
                      {data.account && (
                        <button
                          type="button"
                          className="am-secondary"
                          onClick={() => setEditing(false)}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                ) : (
                  <div>
                    <button
                      className="am-link"
                      onClick={() => {
                        setEditing(true);
                        setConfirm(false);
                        setResolved('');
                      }}
                    >
                      Change payout account
                    </button>
                  </div>
                ))}
              {open && (
                <p className="am-info">
                  {money(open.amount)} is held for your{' '}
                  {open.status.toLowerCase()} withdrawal to {open.bankName} ·{' '}
                  {open.accountNumberMasked}.
                </p>
              )}
              {writable &&
                data.account &&
                !resolved &&
                !editing &&
                open?.status !== 'APPROVED' &&
                (confirm && amount ? (
                  <div className="am-info am-stack">
                    <p>
                      Confirm {money(amount)} to{' '}
                      {open
                        ? open.bankName + ' ' + open.accountNumberMasked
                        : data.account.accountName +
                          ' · ' +
                          data.account.bankName +
                          ' ' +
                          data.account.accountNumberMasked}
                      .
                    </p>
                    <div className="am-actions">
                      <button
                        className="am-primary"
                        disabled={busy}
                        onClick={withdraw}
                      >
                        Confirm withdrawal
                      </button>
                      <button
                        className="am-secondary"
                        disabled={busy}
                        onClick={() => setConfirm(false)}
                      >
                        Back
                      </button>
                    </div>
                  </div>
                ) : (
                  <form
                    className="am-stack"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (amount) setConfirm(true);
                    }}
                  >
                    <label className="am-field">
                      {open ? 'New withdrawal amount' : 'Withdrawal amount'} (₦)
                      <input
                        required
                        inputMode="decimal"
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        placeholder={String(open?.amount ?? data.minimum)}
                      />
                    </label>
                    {text && !amount && (
                      <p role="status" className="am-notice">
                        Enter an amount from {money(data.minimum)} to{' '}
                        {money(max)}, with up to two decimal places.
                      </p>
                    )}
                    <div>
                      <button className="am-primary" disabled={busy || !amount}>
                        {open ? 'Review updated amount' : 'Review withdrawal'}
                      </button>
                    </div>
                  </form>
                ))}
            </>
          )}
        </div>
      </Panel>
      <Panel title="Withdrawal history">
        <div className="am-stack">
          <Filter
            title="Withdrawal status"
            value={filter}
            options={['PENDING', 'APPROVED', 'PAID', 'REJECTED', 'FAILED']}
            onChange={(s) => {
              setFilter(s);
              setPage(1);
            }}
          />
          <Feedback resource={history} />
          {history.value && (
            <>
              {!history.value.items.length && <p>No matching withdrawals.</p>}
              <ul>
                {history.value.items.map((row) => (
                  <li key={row.id} className="am-row">
                    <div>
                      <strong>{money(row.amount)}</strong>
                      <p>
                        {row.bankName} · {row.accountNumberMasked}
                      </p>
                      <p>
                        Requested {date(row.requestedAt)}
                        {row.paidAt && ' · Paid ' + date(row.paidAt)}
                      </p>
                      {row.rejectionReason && <p>{row.rejectionReason}</p>}
                    </div>
                    <Status value={row.status} />
                  </li>
                ))}
              </ul>
              <Pager data={history.value} onPage={setPage} />
            </>
          )}
        </div>
      </Panel>
    </div>
  );
}
