'use client';

import { useEffect, useState } from 'react';
import { categoryApi } from './api';
import { cachedRequest, catalogRows } from './catalog-cache';

type Child = { id: string; slug: string; name: string };

export function useNavigationChildren(department?: { id: string; slug: string }) {
  const id = department?.id === department?.slug ? undefined : department?.id;
  const [result, setResult] = useState<{ id: string; items: Child[]; failed?: boolean }>();
  useEffect(() => {
    if (!id) return;
    let active = true;
    cachedRequest('navigation-children:' + id, async (): Promise<Child[]> => {
      const rows = catalogRows(await categoryApi.getSubcategories(id, true));
      return rows.filter(row => row.status !== 'draft' && (row.isActive ?? row.is_active ?? ['active', 'published'].includes(row.status)))
        .map(row => ({
          id: String(row.id || row._id || row.categoryId || row.uuid),
          name: row.name || row.title || row.displayName,
          slug: String(row.name || '').toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, ''),
        }));
    }).then(
      items => { if (active) setResult({ id, items }); },
      () => { if (active) setResult({ id, items: [], failed: true }); }
    );
    return () => { active = false; };
  }, [id]);
  const current = result?.id === id ? result : undefined;
  return {
    items: current?.items ?? [],
    message: current?.failed ? 'Subcategories are unavailable.' : id && !current ? 'Loading subcategories…' : 'No subcategories',
  };
}
