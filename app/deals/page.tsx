import type { Metadata } from 'next';
import DealResults from './DealResults';
import '../storefront.css';

export const metadata: Metadata = { title: 'Deals | EkivaMart' };

export default async function DealsPage({ searchParams }: { searchParams: Promise<{ campaign?: string }> }) {
  const { campaign } = await searchParams;
  return <DealResults key={campaign || 'all'} campaignId={typeof campaign === 'string' ? campaign : undefined} />;
}
