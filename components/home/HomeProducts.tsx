import { Suspense } from 'react';
import { fetchHomePage } from '@/lib/home-catalog';
import HomeMerchandising from './HomeMerchandising';
import FlashSaleSection from './FlashSaleSection';

async function Feed() {
  const initial = await fetchHomePage({}, AbortSignal.timeout(2200), true).catch(() => undefined);
  return <HomeMerchandising initial={initial} />;
}

export default function HomeProducts() {
  return <>
    <FlashSaleSection />
    <Suspense fallback={<p className="storefront-feed-control" role="status">Loading products…</p>}>
      <Feed />
    </Suspense>
  </>;
}
