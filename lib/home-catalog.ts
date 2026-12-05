import { storefrontUrl } from './api-base-url';
import { mapCatalogProduct, type CatalogItem, type RawCatalogProduct } from './catalog-product';

export const feedPageSize = 24;
export type HomePage = { items: CatalogItem[]; hasNext: boolean };
export type Campaign = { id: string; title: string; deadline: number; clockOffset: number; items: CatalogItem[] };
type Query = { page?: number; deals?: boolean; campaign?: string; limit?: number };

async function readPublic(path: string, signal: AbortSignal, revalidate = false) {
  const response = await fetch(storefrontUrl(path), {
    signal, ...(revalidate ? { next: { revalidate: 60 } } : { cache: 'no-store' as const }),
  });
  if (path === '/merchandising/home' && response.status === 404) return { data: { campaign: null } };
  if (!response.ok) throw new Error('The marketplace is temporarily unavailable.');
  const body = await response.json();
  if (body.success === false) throw new Error('The marketplace is temporarily unavailable.');
  return body;
}

function products(rows: RawCatalogProduct[]) {
  const unique = new Map<string, CatalogItem>();
  for (const row of rows) {
    if (!row?.name || !(row.id || row._id) || (row.status && String(row.status).toLowerCase() !== 'active')) continue;
    const item = mapCatalogProduct(row);
    if (!unique.has(item.id)) unique.set(item.id, item);
  }
  return [...unique.values()];
}

export async function fetchHomePage(query: Query = {}, signal = AbortSignal.timeout(10000), revalidate = false): Promise<HomePage> {
  const page = query.page ?? 1;
  const limit = query.limit ?? feedPageSize;
  const params = new URLSearchParams({
    status: 'active', page: String(page), limit: String(limit),
    sortBy: query.deals ? 'discount' : 'createdAt', sortOrder: 'desc',
  });
  if (query.deals) { params.set('minDiscount', '1'); params.set('inStock', 'true'); }
  if (query.campaign) params.set('campaignId', query.campaign);
  const body = await readPublic('/products?' + params, signal, revalidate);
  const data = body.data;
  const rows = Array.isArray(data) ? data : data?.data ?? data?.products ?? data?.docs ?? data?.items;
  if (!Array.isArray(rows)) throw new Error('The catalogue response could not be read.');
  const totalPages = data?.totalPages ?? body.totalPages;
  const total = data?.total ?? body.total;
  const hasNext = totalPages != null ? page < Number(totalPages) : total != null ? page * limit < Number(total) : rows.length === limit;
  return { items: products(rows), hasNext: hasNext && rows.length > 0 };
}

export async function fetchHomeCampaign(signal = AbortSignal.timeout(4000)): Promise<Campaign | null> {
  const body = await readPublic('/merchandising/home', signal);
  const data = body?.data;
  const campaign = data?.campaign;
  if (!campaign?.id || !campaign.title?.trim() || !Array.isArray(campaign.products)) return null;
  const serverTime = Date.parse(data.serverTime);
  const deadline = Date.parse(campaign.endsAt);
  if (!Number.isFinite(serverTime) || !Number.isFinite(deadline) || deadline <= serverTime) return null;
  return { id: String(campaign.id), title: campaign.title.trim(), deadline,
    clockOffset: serverTime - Date.now(), items: products(campaign.products) };
}

export function activeOffers(items: CatalogItem[], now: number): CatalogItem[] {
  return items.filter(item => item.isInStock && item.price >= 0 && item.compareAtPrice != null
    && item.compareAtPrice > item.price && (item.compareAtPrice - item.price) * 100 >= item.compareAtPrice
    && (!item.saleEnd || item.saleEnd > now)).sort((a, b) => (b.discountPercent ?? 0) - (a.discountPercent ?? 0));
}
