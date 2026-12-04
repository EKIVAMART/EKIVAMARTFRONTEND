'use client';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { label } from '@/lib/referrals';
import type { AmbassadorPage } from '@/lib/ambassador-types';

export function errorText(
  error: unknown,
  fallback = 'Please check your connection and try again.'
) {
  if (!error || typeof error !== 'object') return fallback;
  const detail = error as {
    code?: string;
    statusCode?: number;
    message?: string;
    requestId?: string;
  };
  if (
    detail.code === 'OFFLINE' ||
    detail.code === 'ERR_NETWORK' ||
    detail.code === 'NO_RESPONSE'
  )
    return 'We couldn’t reach EkivaMart. Check your connection and try again.';
  if (
    detail.statusCode === 404 &&
    (!detail.message ||
      /cannot (get|post)|route not found|endpoint/i.test(detail.message))
  )
    return 'This service is currently unavailable. Please try again later.';
  if (detail.statusCode && detail.statusCode >= 500)
    return (
      'EkivaMart couldn’t complete this request. Please try again.' +
      (detail.requestId ? ' Support reference ' + detail.requestId + '.' : '')
    );
  return detail.message || fallback;
}

export function useResource<T>(load: () => Promise<T>, enabled = true) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{
    load: typeof load;
    version: number;
    value?: T;
    error?: string;
  }>();
  const reload = useCallback(() => setVersion((n) => n + 1), []);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    load().then(
      (value) => {
        if (active) setResult({ load, version, value });
      },
      (e) => {
        if (active) setResult({ load, version, error: errorText(e) });
      }
    );
    return () => {
      active = false;
    };
  }, [load, version, enabled]);
  const current =
    enabled && result?.load === load && result.version === version
      ? result
      : undefined;
  return {
    value: current?.value,
    error: current?.error,
    loading: enabled && !current,
    reload,
  };
}

export function Feedback({
  resource,
}: {
  resource: { error?: string; loading: boolean; reload: () => void };
}) {
  if (resource.error)
    return (
      <div className="am-notice" role="alert">
        {resource.error}{' '}
        <button type="button" className="am-link" onClick={resource.reload}>
          Try again
        </button>
      </div>
    );
  return resource.loading ? (
    <p role="status" className="am-muted">
      Loading…
    </p>
  ) : null;
}

export function Pager({
  data,
  onPage,
}: {
  data: Pick<AmbassadorPage<unknown>, 'total' | 'page' | 'limit'>;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(data.total / data.limit));
  return pages > 1 ? (
    <nav className="am-pager" aria-label="Results pages">
      <button
        className="am-secondary"
        disabled={data.page <= 1}
        onClick={() => onPage(data.page - 1)}
      >
        Previous
      </button>
      <span>
        Page {data.page} of {pages}
      </span>
      <button
        className="am-secondary"
        disabled={data.page >= pages}
        onClick={() => onPage(data.page + 1)}
      >
        Next
      </button>
    </nav>
  ) : null;
}

export function Filter({
  options,
  value,
  onChange,
  title = 'Status',
}: {
  options: string[];
  value: string;
  onChange: (v: string) => void;
  title?: string;
}) {
  return (
    <label className="am-field">
      {title}
      <select
        aria-label={title}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">All</option>
        {options.map((s) => (
          <option key={s} value={s}>
            {label(s)}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Panel({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="am-panel">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
export function Status({ value }: { value: string }) {
  return (
    <span className="am-status" data-status={value}>
      {label(value)}
    </span>
  );
}
