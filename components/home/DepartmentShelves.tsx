'use client';

import { Fragment, useEffect, useRef, type ReactNode } from 'react';
import Link from 'next/link';
import type { CatalogShelf } from '@/lib/use-home-shelves';
import { departmentSlug, homepageDepartmentMinimum, homepageDepartments } from '@/lib/data/departments';
import CategoryRail from './CategoryRail';
import ProductCard from './ProductCard';

const shelfIdPrefix = 'department-shelf-';

export default function DepartmentShelves({
  shelves, loadDepartment, enabled = true, afterShelf,
}: {
  shelves: Record<string, CatalogShelf>;
  loadDepartment: (slug: string) => Promise<void>;
  enabled?: boolean;
  afterShelf?: (slug: string) => ReactNode;
}) {
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const region = container.current;
    if (!enabled || !region) return;
    const load = () => {
      for (const [name] of homepageDepartments) void loadDepartment(departmentSlug(name));
    };
    if (!('IntersectionObserver' in window)) {
      const frame = requestAnimationFrame(load);
      return () => cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      load();
    }, { rootMargin: '800px 0px' });
    observer.observe(region);
    return () => observer.disconnect();
  }, [loadDepartment, enabled]);
  return (
    <div ref={container} className="min-h-px">
      {homepageDepartments.map(([name, caption]) => {
        const slug = departmentSlug(name);
        const href = `/categories/${slug}`;
        const products = shelves[slug]?.items ?? [];
        return (
          <Fragment key={slug}>
            {products.length >= homepageDepartmentMinimum && <CategoryRail
              id={shelfIdPrefix + slug}
              title={name}
              products
              href={href}
              linkLabel="View all"
              caption={<Link href={href} className="ek-department-caption">{caption}</Link>}
            >
              {products.map(item => <ProductCard key={item.id} product={item} />)}
            </CategoryRail>}
            {afterShelf?.(slug)}
          </Fragment>
        );
      })}
    </div>
  );
}
