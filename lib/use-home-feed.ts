'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchHomePage, type HomePage } from './home-catalog';
import type { CatalogItem } from './catalog-product';

function mixByDepartment(items: CatalogItem[], previous?: CatalogItem) {
  const groups = new Map<string, CatalogItem[]>();
  for (const item of items) {
    const group = groups.get(item.categoryKey);
    if (group) group.push(item);
    else groups.set(item.categoryKey, [item]);
  }
  const ordered: CatalogItem[] = [];
  let last = previous;
  while (groups.size) {
    const choices = [...groups].sort((a, b) => b[1].length - a[1].length);
    const others = choices.filter(([category]) => category !== last?.categoryKey);
    const pool = others.length ? others : choices;
    const [key, group] = pool.find(([, values]) => values[0].storeName !== last?.storeName) ?? pool[0];
    const next = group.shift()!;
    ordered.push(next);
    last = next;
    if (!group.length) groups.delete(key);
  }
  return ordered;
}

export function useHomeFeed(initial?: HomePage, deals = false, campaign?: string, enabled = true) {
  const [items, setItems] = useState(() => initial ? mixByDepartment(initial.items) : []);
  const [hasNext, setHasNext] = useState(initial?.hasNext ?? true);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>(initial ? 'ready' : 'loading');
  const page = useRef(initial ? 2 : 1);
  const request = useRef<AbortController | null>(null);
  const load = useCallback(async () => {
    if (!enabled || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setState('loading');
    try {
      const result = await fetchHomePage({ page: page.current, deals, campaign },
        AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]));
      if (controller.signal.aborted) return;
      setItems(before => {
        const seen = new Set(before.map(item => item.id));
        const more = result.items.filter(item => !seen.has(item.id));
        return before.concat(deals ? more : mixByDepartment(more, before.at(-1)));
      });
      page.current += 1;
      setHasNext(result.hasNext);
      setState('ready');
    } catch {
      if (!controller.signal.aborted) setState('error');
    } finally {
      if (request.current === controller) request.current = null;
    }
  }, [campaign, deals, enabled]);

  useEffect(() => {
    if (!initial && enabled) void load();
    return () => { request.current?.abort(); request.current = null; };
  }, [enabled, initial, load]);

  return { items, hasNext, state, load };
}
