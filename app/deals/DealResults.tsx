'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import ProductCard from '@/components/home/ProductCard';
import { activeOffers } from '@/lib/home-catalog';
import { useHomeCampaign, useOfferClock } from '@/lib/use-home-campaign';
import { useHomeFeed } from '@/lib/use-home-feed';
import { fetchWishlist } from '@/lib/features/wishlist/wishlistSlice';
import { useAppDispatch, useAppSelector } from '@/lib/hooks';

export default function DealResults({ campaignId }: { campaignId?: string }) {
  const [revision, setRevision] = useState(0);
  const { campaign, loading: checking, unavailable } = useHomeCampaign(revision);
  const selected = campaign?.id === campaignId ? campaign : null;
  const feed = useHomeFeed(undefined, true, campaignId, !campaignId || !!selected);
  const now = useOfferClock(Boolean(campaignId && campaign) || feed.items.some(item => item.saleEnd > 0));
  const serverNow = now + (selected?.clockOffset ?? 0);
  const closed = campaignId && !checking && (!selected || selected.deadline <= serverNow);
  const items = closed ? [] : activeOffers(feed.items, serverNow);
  const dispatch = useAppDispatch();
  const signedIn = useAppSelector(state => state.auth.isAuthenticated);
  useEffect(() => { if (signedIn) dispatch(fetchWishlist()); }, [signedIn, dispatch]);

  return <div className="storefront-directory">
    <nav aria-label="Breadcrumb"><Link href="/">Home</Link> / Deals</nav>
    <div className="storefront-heading"><h1>{selected?.title ?? 'Deals'}</h1>
      <Link href="/categories/shop" className="storefront-link">Shop all products</Link>
    </div>
    {campaignId && unavailable ? <div className="storefront-feed-control">
      <p role="status">The flash sale couldn’t be loaded.</p>
      <button type="button" className="storefront-action" onClick={() => setRevision(value => value + 1)}>Try again</button>
    </div> : closed ? <p role="status">This flash sale is no longer available. <Link href="/deals" className="storefront-link">Browse current deals</Link></p> : <>
      <div className="storefront-product-grid">
        {items.map(item => <ProductCard key={item.id} product={item} />)}
      </div>
      <div className="storefront-feed-control">
        {feed.state === 'loading' && <p role="status">Loading deals…</p>}
        {feed.state === 'error' && <p role="status">Deals couldn’t be loaded.</p>}
        {feed.state === 'ready' && !items.length && !feed.hasNext && <p>There are no live offers right now.</p>}
        {feed.hasNext && feed.state !== 'loading' && <button className="storefront-action" type="button"
          onClick={() => void feed.load()}>{feed.state === 'error' ? 'Try again' : 'Load more deals'}</button>}
      </div>
    </>}
  </div>;
}
