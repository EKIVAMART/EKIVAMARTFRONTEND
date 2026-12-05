'use client';

import { useEffect, useState } from 'react';
import { fetchHomeCampaign, type Campaign } from './home-catalog';

export function useHomeCampaign(revision = 0) {
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let timer: number | undefined;
    async function refresh() {
      try {
        const next = await fetchHomeCampaign(AbortSignal.any([controller.signal, AbortSignal.timeout(4000)]));
        if (controller.signal.aborted) return;
        setCampaign(next);
        setUnavailable(false);
        if (next) {
          const remaining = next.deadline - (Date.now() + next.clockOffset);
          timer = window.setTimeout(() => { void refresh(); },
            Math.max(1, Math.min(remaining, 2147483647)));
        }
      } catch {
        if (!controller.signal.aborted) {
          setCampaign(null);
          setUnavailable(true);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void refresh();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [revision]);
  return { campaign, loading, unavailable };
}

export function useOfferClock(timed: boolean) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!timed) return;
    const update = () => setNow(Date.now());
    update();
    const timer = window.setInterval(update, 1000);
    document.addEventListener('visibilitychange', update);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', update); };
  }, [timed]);
  return now;
}
