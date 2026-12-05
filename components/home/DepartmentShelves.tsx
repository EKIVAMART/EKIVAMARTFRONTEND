'use client';

import { Fragment, useEffect, useRef, type ReactNode } from 'react';
import Link from 'next/link';
import type { CatalogShelf } from '@/lib/use-home-shelves';
import { departmentSlug, homepageDepartments } from '@/lib/data/departments';
import CategoryRail from './CategoryRail';
import ProductCard from './ProductCard';
import ProductRowSkeleton from './ProductRowSkeleton';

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
    if (!enabled || !container.current) return;
    const sections = Array.from(container.current.children).filter(section => section.id.startsWith(shelfIdPrefix));
    const load = (section: Element) => {
      void loadDepartment(section.id.slice(shelfIdPrefix.length));
    };
    if (!('IntersectionObserver' in window)) { sections.forEach(load); return; }
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) { load(entry.target); observer.unobserve(entry.target); }
      });
    }, { rootMargin: '800px 0px' });
    sections.forEach(section => observer.observe(section));
    return () => observer.disconnect();
  }, [loadDepartment, enabled]);
  return (
    <div ref={container} style={{ display: 'contents' }}>
      {homepageDepartments.map(([name, caption]) => {
        const slug = departmentSlug(name);
        const href = `/categories/${slug}`;
        const { items: products, state } = shelves[slug];
        return (
          <Fragment key={slug}>
            <CategoryRail
              id={shelfIdPrefix + slug}
              title={name}
              products
              loading={state === 'loading' && !products.length}
              href={href}
              linkLabel="View all"
              caption={<Link href={href} className="ek-department-caption">{caption}</Link>}
            >
              {products.length ? (
                products.map((item) => (
                  <ProductCard key={item.id} product={item} />
                ))
              ) : state === 'loading' ? (
                <ProductRowSkeleton />
              ) : (
                <p role="status">
                  {state === 'error'
                      ? 'Products are temporarily unavailable. '
                      : 'New products are on their way. '}
                  <Link href={href}>Explore {name.toLowerCase()}</Link>
                </p>
              )}
            </CategoryRail>
            {afterShelf?.(slug)}
          </Fragment>
        );
      })}
    </div>
  );
}
