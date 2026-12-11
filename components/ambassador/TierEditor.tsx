'use client';
import { useRef, useState } from 'react';
import { staffApi } from '@/lib/api-ambassador';
import { parseAmount, tierError, type PriceTier } from '@/lib/referrals';
import { errorText, Feedback, Panel, useResource } from './shared';

const fields = [
  'maxPrice',
  'additionalPrice',
  'ambassadorReward',
  'customerDiscount',
] as const;
const names = [
  'Upper price limit',
  'Additional price',
  'Ambassador reward',
  'Customer discount',
];
type Draft = Record<(typeof fields)[number], string>;
function blank(): Draft {
  return {
    maxPrice: '',
    additionalPrice: '',
    ambassadorReward: '',
    customerDiscount: '',
  };
}
function Editor({ tiers, unlockThreshold, onSave }: {
  tiers: PriceTier[];
  unlockThreshold?: number;
  onSave: () => void;
}) {
  const [threshold, setThreshold] = useState('');
  const [rows, setRows] = useState<Draft[]>(() =>
    tiers.map((t) => ({
      maxPrice: t.maxPrice === null ? '' : String(t.maxPrice),
      additionalPrice: String(t.additionalPrice),
      ambassadorReward: String(t.ambassadorReward),
      customerDiscount: String(t.customerDiscount),
    }))
  );
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (lock.current) return;
    const next: PriceTier[] = rows.map((row, i) => ({
      maxPrice:
        i === rows.length - 1 ? null : (parseAmount(row.maxPrice) ?? NaN),
      additionalPrice: parseAmount(row.additionalPrice) ?? NaN,
      ambassadorReward: parseAmount(row.ambassadorReward) ?? NaN,
      customerDiscount: parseAmount(row.customerDiscount) ?? NaN,
    }));
    const amount = threshold.trim() ? parseAmount(threshold) : undefined;
    if (amount === null) {
      setError('Enter a non-negative unlock amount with up to two decimal places.');
      return;
    }
    const invalid = tierError(next);
    setError(invalid ?? '');
    if (invalid) return;
    if (!confirm) {
      setConfirm(true);
      return;
    }
    lock.current = true;
    setBusy(true);
    try {
      await staffApi.saveTiers(next, amount);
      onSave();
    } catch (e) {
      setError(errorText(e));
      setConfirm(false);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <form className="am-stack" onSubmit={save}>
      {typeof unlockThreshold === 'number' && (
        <label className="am-field">
          Unlock amount (₦)
          <input
            inputMode="decimal"
            disabled={busy || confirm}
            value={threshold}
            placeholder={String(unlockThreshold)}
            onChange={(event) => setThreshold(event.target.value)}
          />
          <small>Leave blank to keep {unlockThreshold.toLocaleString('en-NG')} naira. Enter 0 to remove the minimum.</small>
        </label>
      )}
      {rows.map((row, i) => (
        <fieldset className="am-panel" disabled={busy || confirm} key={i}>
          <legend>Price band {i + 1}</legend>
          <div className="am-grid">
            {fields.map((key, k) => (
              <label className="am-field" key={key}>
                {names[k]} (₦)
                {key === 'maxPrice' && i === rows.length - 1 ? (
                  <input value="No upper limit" readOnly />
                ) : (
                  <input
                    inputMode="decimal"
                    required
                    value={row[key]}
                    onChange={(e) =>
                      setRows((current) =>
                        current.map((r, j) =>
                          j === i ? { ...r, [key]: e.target.value } : r
                        )
                      )
                    }
                  />
                )}
              </label>
            ))}
          </div>
          {i < rows.length - 1 && (
            <button
              className="am-link"
              type="button"
              onClick={() =>
                setRows((current) => current.filter((_, j) => j !== i))
              }
            >
              Remove band
            </button>
          )}
        </fieldset>
      ))}
      {error && (
        <p className="am-notice" role="alert">
          {error}
        </p>
      )}
      {confirm && (
        <p className="am-info">
          Replace the current price bands? New orders will use these amounts
          immediately.
        </p>
      )}
      <div className="am-actions">
        {!confirm && (
          <button
            type="button"
            className="am-secondary"
            onClick={() =>
              setRows((current) => [
                ...current.slice(0, -1),
                blank(),
                ...current.slice(-1),
              ])
            }
          >
            Add price band
          </button>
        )}
        <button className="am-primary" disabled={busy}>
          {confirm ? 'Confirm price bands' : 'Review price bands'}
        </button>
        {confirm && (
          <button
            className="am-secondary"
            type="button"
            disabled={busy}
            onClick={() => setConfirm(false)}
          >
            Back
          </button>
        )}
      </div>
    </form>
  );
}
export function TierEditor() {
  const table = useResource(staffApi.tiers);
  const [saved, setSaved] = useState(false);
  return (
    <Panel title="Referral price bands">
      <div className="am-stack">
        {saved && (
          <p role="status" className="am-info">
            Price bands saved.
          </p>
        )}
        <Feedback resource={table} />
        {table.value && (
          <Editor
            unlockThreshold={Array.isArray(table.value) ? undefined : table.value.unlockThreshold}
            tiers={Array.isArray(table.value) ? table.value : table.value.tiers}
            onSave={() => {
              setSaved(true);
              table.reload();
            }}
          />
        )}
      </div>
    </Panel>
  );
}
