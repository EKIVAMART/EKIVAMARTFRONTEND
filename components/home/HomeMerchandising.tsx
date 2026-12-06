'use client';

import { festiveSeason } from '@/lib/seasonal-theme';
import { Fragment, useEffect, useRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa6';
import { useHomeFeed } from '@/lib/use-home-feed';
import { homeCollections } from '@/lib/data/home-collections';
import { feedPageSize, type HomePage } from '@/lib/home-catalog';
import { useAppDispatch, useAppSelector } from '@/lib/hooks';
import { fetchWishlist } from '@/lib/features/wishlist/wishlistSlice';
import ProductCard from './ProductCard';
import MarketplaceRail from './CategoryRail';
import DiscoveryShelves from './DiscoveryShelves';
import CollectionFeature from './CollectionFeature';

const feedCollections = homeCollections.filter(collection => collection.slug !== 'style' && collection.slug !== 'tech');

const breakpoints = ['(min-width: 640px)', '(min-width: 930px)'];
function columns() {
  return 2 + breakpoints.filter(query => window.matchMedia(query).matches).length;
}
function watchColumns(update: () => void) {
  const queries = breakpoints.map(query => window.matchMedia(query));
  queries.forEach(query => query.addEventListener('change', update));
  return () => queries.forEach(query => query.removeEventListener('change', update));
}

export default function HomeMerchandising({ initial }: { initial?: HomePage }) {
  const { items, hasNext, state, load } = useHomeFeed(initial);
  const dispatch = useAppDispatch();
  const signedIn = useAppSelector(state => state.auth.isAuthenticated);
  useEffect(() => { if (signedIn) dispatch(fetchWishlist()); }, [signedIn, dispatch]);
  const columnCount = useSyncExternalStore(watchColumns, columns, () => 2);
  const desktopRail = columnCount === 4;
  const sentinel = useRef<HTMLDivElement>(null);
  const loading = state === 'loading';
  useEffect(() => {
    if (desktopRail || !hasNext || state !== 'ready' || !sentinel.current || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { observer.disconnect(); void load(); }
    }, { rootMargin: '320px 0px' });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [desktopRail, hasNext, state, load]);

  const rows = Array.from({ length: Math.ceil(items.length / columnCount) }, (_, index) =>
    items.slice(index * columnCount, (index + 1) * columnCount)
  );
  const ended = !hasNext || state === 'error';
  const inserted = Math.min(feedCollections.length, Math.floor((rows.length + 1) / 3));

  const giftPicks = festiveSeason ? items.slice(0, feedPageSize).filter(item => item.isInStock)
    .sort((a, b) => Number(b.featured) - Number(a.featured) || b.sold - a.sold).slice(0, 4) : [];

  return (<>
    {giftPicks.length > 0 && <section className="storefront-feed season-gift-picks" aria-labelledby="gift-picks">
      <div className="storefront-heading"><h2 id="gift-picks">Gifts to give this season</h2></div>
      <div className="storefront-product-grid">{giftPicks.map(item =>
        <ProductCard key={item.id} product={item} />)}</div>
    </section>}
    <DiscoveryShelves initialItems={items} desktopRail={desktopRail} />
    <div className="storefront-feed">
      {desktopRail ? <MarketplaceRail
        products
        title="Explore the marketplace"
        loading={loading && !items.length}
        onEndReached={hasNext && state === 'ready' ? load : undefined}
      >
        {items.map(item => <ProductCard key={item.id} product={item} />)}
      </MarketplaceRail> : <>

      <div className="storefront-heading">
        <h2 id="marketplace-products">Explore the marketplace</h2>
        <Link href="/categories/shop" className="storefront-link">Shop all products</Link>
      </div>
      {rows.map((row, index) => {
        const collection = (index - 1) % 3 === 0 ? feedCollections[(index - 1) / 3] : undefined;
        return <Fragment key={row[0].id}>
          <div className="storefront-product-grid">
            {row.map(item => <ProductCard key={item.id} product={item} />)}
          </div>
          {collection && <CollectionFeature collection={collection} />}
          {index === 9 && <a className="storefront-contact" href="https://wa.me/2349069910407">
            <FaWhatsapp size={24} aria-hidden="true" />
            Chat with EkivaMart on WhatsApp <ChevronRight size={17} aria-hidden="true" />
          </a>}
        </Fragment>;
      })}
      </>}
      <div className="storefront-feed-control" ref={sentinel}>
        {loading && <p role="status">Loading products…</p>}
        {!loading && !items.length && !hasNext && <p role="status">There are no products available right now.</p>}
        {state === 'error' && <p role="status">Products couldn’t be loaded.</p>}
        {state === 'error' && hasNext && <button type="button" className="storefront-action" onClick={() => void load()}>
          Try again
        </button>}
      </div>
      {!desktopRail && ended && feedCollections.slice(inserted).map(collection =>
        <CollectionFeature key={collection.slug} collection={collection} />
      )}
    </div>
  </>);
}
