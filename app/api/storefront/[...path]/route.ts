import { API_BASE_URL } from '@/lib/api-base-url';

const paths = /^(?:products(?:\/[\w-]+)?|categories(?:\/[\w-]+\/children)?|merchandising\/home|referrals\/program)$/;
const filters = ['page', 'limit', 'categoryId', 'searchQuery', 'sortBy', 'sortOrder', 'inStock',
  'minPrice', 'maxPrice', 'minDiscount', 'maxDiscount', 'state', 'town', 'lga', 'campaignId',
  'vendorId', 'storeId', 'brand', 'origin', 'condition', 'color', 'size', 'tags', 'returnWindow',
  'returnShipping', 'warrantyPeriod'] as const;

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.join('/');
  if (!paths.test(path)) return Response.json({ success: false }, { status: 404 });
  const url = new URL(API_BASE_URL + '/' + path);
  const incoming = new URL(request.url).searchParams;
  if (path === 'products' || path === 'categories') {
    for (const key of filters) {
      const value = incoming.get(key);
      if (value) url.searchParams.set(key, value);
    }
    if (path === 'products') url.searchParams.set('status', 'active');
  }
  try {
    const response = await fetch(url, {
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(12000)]),
      cache: 'no-store', headers: { Accept: 'application/json' },
    });
    if (path === 'merchandising/home' && response.status === 404) {
      return Response.json({ success: true, data: { campaign: null } }, { headers: { 'Cache-Control': 'no-store' } });
    }
    if (!response.ok) return Response.json({ success: false }, { status: response.status });
    const body = await response.json();
    if (path.startsWith('products/') && body?.data?.status && String(body.data.status).toLowerCase() !== 'active') {
      return Response.json({ success: false }, { status: 404 });
    }
    return Response.json(body, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ success: false, message: 'The catalogue is temporarily unavailable.' }, { status: 502 });
  }
}
