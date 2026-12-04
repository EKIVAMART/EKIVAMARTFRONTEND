'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Zap } from 'lucide-react';
import { activeOffers, fetchHomePage } from '@/lib/home-catalog';
import type { CatalogItem } from '@/lib/catalog-product';
import { useHomeCampaign, useOfferClock } from '@/lib/use-home-campaign';
import ProductCard from './ProductCard';

function Countdown({ seconds, campaign }: { seconds: number; campaign: boolean }) {
  const values = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  return <div className="sale-countdown" role="timer" aria-live="off">
    <span>{campaign ? 'Ends in' : 'Next offer ends in'}</span>
    {values.map((value, i) => <span key={i} className="sale-clock-unit">
      <b>{String(value).padStart(2, '0')}</b>{['h', 'm', 's'][i]}
    </span>)}
  </div>;
}

export default function FlashSaleSection() {
  const [revision, setRevision] = useState(0);
  const { campaign, loading: campaignLoading } = useHomeCampaign(revision);
  const [ordinary, setOrdinary] = useState<CatalogItem[]>([]);
  const [state, setState] = useState<'loading' | 'error' | 'ready'>('loading');
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  useEffect(() => {
    const controller = new AbortController();
    fetchHomePage({ deals: true, limit: 12 }, AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]))
      .then(page => { if (!controller.signal.aborted) { setOrdinary(page.items); setState('ready'); } })
      .catch(() => { if (!controller.signal.aborted) setState('error'); });
    return () => controller.abort();
  }, [revision]);

  const now = useOfferClock(Boolean(campaign) || ordinary.some(item => item.saleEnd > 0));
  const serverNow = now + (campaign?.clockOffset ?? 0);
  const timed = campaign && campaign.deadline > serverNow ? activeOffers(campaign.items, serverNow) : [];
  const hasCampaign = Boolean(timed.length && campaign);
  const items = hasCampaign ? timed : activeOffers(ordinary, now);
  const earliest = Math.min(...items.map(item => item.saleEnd || Infinity));
  const seconds = hasCampaign && campaign ? Math.ceil((campaign.deadline - serverNow) / 1000)
    : Number.isFinite(earliest) ? Math.ceil((earliest - now) / 1000) : 0;
  const href = hasCampaign && campaign ? '/deals?campaign=' + encodeURIComponent(campaign.id) : '/deals';
  const title = hasCampaign && campaign ? campaign.title : seconds ? 'Flash sales & deals' : items.length ? 'Deals' : 'Flash sales';
  const loading = !items.length && (state === 'loading' || campaignLoading);
  const count = items.length;

  useEffect(() => {
    const row = track.current;
    if (!row) return;
    function update() {
      if (!row) return;
      setEdges({ start: row.scrollLeft <= 1, end: row.scrollLeft + row.clientWidth >= row.scrollWidth - 1 });
    }
    update();
    const observer = new ResizeObserver(update);
    observer.observe(row);
    row.addEventListener('scroll', update, { passive: true });
    return () => { observer.disconnect(); row.removeEventListener('scroll', update); };
  }, [count]);
  function slide(direction: number) {
    const row = track.current;
    if (row) row.scrollBy({ left: direction * row.clientWidth, behavior: 'auto' });
  }
  function retry() { setState('loading'); setRevision(value => value + 1); }

  return (
    <section className={'storefront-sale' + (count ? ' has-offers' : '')} id="special-offers" aria-labelledby="sale-heading">
      <div className="sale-heading">
        <div className="sale-identity">
          <Zap aria-hidden="true" size={30} strokeWidth={1.8} />
          <div>
            <h2 id="sale-heading">{title}</h2>
            {!count && <p role="status">{loading ? 'Checking offers…' : state === 'error' ? 'Offers couldn’t be loaded.' : 'There are no live offers right now.'}</p>}
          </div>
        </div>
        <div className="sale-controls">
          {seconds > 0 && <Countdown seconds={seconds} campaign={hasCampaign} />}
          {state === 'error' && !loading && !count && <button type="button" onClick={retry}>Try again</button>}
          {!loading && <Link href={count ? href : '/categories/shop'}>{count ? 'View all deals' : 'Shop all products'}<ChevronRight size={16} aria-hidden="true" /></Link>}
        </div>
      </div>
      {count > 0 && <>
        <div className="sale-track" id="home-sale-products" ref={track} tabIndex={0} role="region" aria-label="Sale products">
          {items.map(item => <ProductCard key={item.id} product={item} compact />)}
        </div>
        {(!edges.start || !edges.end) && <div className="sale-scroll">
          <button type="button" aria-label="Previous sale products" aria-controls="home-sale-products" disabled={edges.start} onClick={() => slide(-1)}><ChevronLeft size={18} /></button>
          <button type="button" aria-label="Next sale products" aria-controls="home-sale-products" disabled={edges.end} onClick={() => slide(1)}><ChevronRight size={18} /></button>
        </div>}
      </>}
    </section>
  );
}
