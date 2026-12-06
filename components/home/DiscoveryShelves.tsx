'use client';

import { activeOffers } from '@/lib/home-catalog';
import { useEffect, useState, type ReactNode } from 'react';
import {
  useMarketplaceCatalog,
  type CatalogItem,
} from '@/lib/use-marketplace-catalog';
import { useAppSelector } from '@/lib/hooks';
import MarketplaceRail from './CategoryRail';
import Link from 'next/link';
import Image from 'next/image';
import {
  departmentSlug,
  departments,
  homepageDepartmentMinimum,
  homepageDepartments,
} from '@/lib/data/departments';
import { homeCollections } from '@/lib/data/home-collections';
import CollectionFeature from './CollectionFeature';
import ProductCard from './ProductCard';
import ProductRowSkeleton from './ProductRowSkeleton';
import DepartmentShelves from './DepartmentShelves';
import { useHomeShelves } from '@/lib/use-home-shelves';

function Shelf({
  title,
  items,
  empty,
  id,
  children,
  href,
  loading = false,
}: {
  title: string;
  items: CatalogItem[];
  empty: ReactNode;
  id?: string;
  children?: ReactNode;
  href?: string;
  loading?: boolean;
}) {
  return (
    <MarketplaceRail
      title={title}
      products
      loading={loading && !items.length}
      id={id}
      caption={children}
      href={href}
      linkLabel={href ? 'View category' : 'Shop all products'}
    >
      {items.length ? (
        items
          .slice(0, 10)
          .map((item) => <ProductCard key={item.id} product={item} />)
      ) : loading ? (
        <ProductRowSkeleton />
      ) : (
        <p>{empty}</p>
      )}
    </MarketplaceRail>
  );
}

const collectionsBySlug = new Map(homeCollections.map(collection => [collection.slug, collection]));
const collectionsAfterDepartment: Partial<Record<string, string>> = {
  fashion: 'appliances',
  'bags-luggage': 'beauty',
  'beauty-cosmetics': 'pantry',
  'groceries-food': 'family',
};

function renderCollection(slug: string | undefined) {
  if (!slug) return null;
  const collection = collectionsBySlug.get(slug);
  return collection && <CollectionFeature collection={collection} />;
}

export default function DiscoveryShelves({ initialItems, desktopRail }: {
  initialItems: CatalogItem[];
  desktopRail: boolean;
}) {
  const saved = useAppSelector(state => state.wishlist.items);
  const signedIn = useAppSelector(state => state.auth.isAuthenticated);
  const catalog = useMarketplaceCatalog();
  const items = catalog.items.length ? catalog.items : initialItems;
  const state = catalog.state;
  const { offers: offerCatalog, departments: departmentShelves, loadDepartment } = useHomeShelves();
  const [saleTime, setSaleTime] = useState(Date.now);
  useEffect(() => {
    const deadlines = offerCatalog.items.map(item => item.saleEnd).filter(end => end > saleTime);
    if (!deadlines.length) return;
    const timeout = window.setTimeout(() => setSaleTime(Date.now()),
      Math.min(2147483647, Math.max(1, Math.min(...deadlines) - Date.now())));
    return () => window.clearTimeout(timeout);
  }, [offerCatalog.items, saleTime]);
  const offers = activeOffers(offerCatalog.items, saleTime);
  const catalogError = state === 'error' ? 'Products are temporarily unavailable.' : null;
  const newest = [...items].sort((a, b) => b.added - a.added);
  const popular = [...items].sort(
    (a, b) => b.sold - a.sold || b.reviewCount - a.reviewCount
  );
  const seen = new Set<string>();
  const featured = [...items]
    .sort((a, b) => Number(b.featured) - Number(a.featured))
    .filter((p) => {
      const key = p.categoryKey + '|' + p.storeName;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  const interests = new Set(
    items
      .filter((p) => signedIn && saved.includes(p.id))
      .map((p) => p.categoryKey)
      .filter(Boolean)
  );
  const related = popular.filter(
    (p) => interests.has(p.categoryKey) && !saved.includes(p.id)
  );
  const byDepartment = new Map<string, CatalogItem[]>();
  for (const item of items) {
    const slug = departmentSlug(item.categoryName);
    if (!slug) continue;
    const group = byDepartment.get(slug) ?? [];
    group.push(item);
    byDepartment.set(slug, group);
  }
  const fixedDepartments = new Set(
    homepageDepartments.map(([name]) => departmentSlug(name))
  );
  const stocked = departments.filter(
    (name) =>
      !fixedDepartments.has(departmentSlug(name)) &&
      (byDepartment.get(departmentSlug(name))?.length ?? 0) >= homepageDepartmentMinimum
  );
  const rotation =
    Math.floor(saleTime / 86400000) % Math.max(1, stocked.length);
  const spotlight = [
    ...stocked.slice(rotation),
    ...stocked.slice(0, rotation),
  ].slice(0, 5);
  const saleDepartments = departments.filter((name) =>
    offers.some(
      (product) => departmentSlug(product.categoryName) === departmentSlug(name)
    )
  );
  return (
    <div className="storefront-discovery">
      <Shelf
        title="Trending now"
        loading={state === 'loading'}
        items={popular}
        empty={catalogError ?? 'Popular products will appear here.'}
      />
      {renderCollection('style')}
      {!desktopRail && renderCollection('tech')}
      <Shelf
        title="Featured products"
        loading={state === 'loading'}
        items={featured}
        empty={catalogError ?? 'Our next selection is on its way.'}
      />
      {desktopRail && renderCollection('tech')}
      {spotlight.map((name) => {
        const slug = departmentSlug(name);
        return (
          <Shelf
            key={slug}
            title={name}
            href={`/categories/${slug}`}
            items={byDepartment.get(slug)!}
            empty=""
          />
        );
      })}
      <DepartmentShelves
        shelves={departmentShelves}
        loadDepartment={loadDepartment}
        afterShelf={desktopRail ? slug => renderCollection(collectionsAfterDepartment[slug]) : undefined}
      />
      <Shelf
        title="New arrivals"
        loading={state === 'loading'}
        items={newest}
        empty={catalogError ?? 'New products will appear here.'}
      />
      <Shelf
        title="Recommended for you"
        loading={state === 'loading'}
        items={
          related.length
            ? related
            : featured.slice(4).concat(featured.slice(0, 4))
        }
        empty={catalogError ?? 'Explore the marketplace to discover more products.'}
      >
        <p className="ek-shelf-caption">
          {related.length
            ? 'Inspired by your wishlist.'
            : 'Discover more from across the marketplace.'}
        </p>
      </Shelf>
      {saleDepartments.length > 0 && (
        <MarketplaceRail
          products
          title="Shop the sale"
          href="/deals"
          linkLabel="See special offers"
        >
          {saleDepartments.map((name) => {
            const slug = departmentSlug(name);
            const item = offers.find(
              (product) => departmentSlug(product.categoryName) === slug
            )!;
            return (
              <Link className="ek-sale-department" href={item.href!} key={slug}>
                <Image
                  src={item.image}
                  alt=""
                  width={160}
                  height={130}
                  sizes="160px"
                />
                <strong>{name}</strong>
                <span>
                  {item.name} · {item.discountPercent}% off
                </span>
              </Link>
            );
          })}
        </MarketplaceRail>
      )}
    </div>
  );
}
