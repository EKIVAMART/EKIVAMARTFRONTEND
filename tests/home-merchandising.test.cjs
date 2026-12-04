const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');

function load(file, imports = {}, globals = {}) {
  const { outputText } = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  runInNewContext(outputText, { exports, require: key => imports[key], URLSearchParams, AbortSignal, ...globals });
  return exports;
}

const mapping = load('lib/data/landing-product.ts');
const catalog = load('lib/catalog-product.ts', { '@/lib/data/landing-product': mapping });
function api(reply) {
  return load('lib/home-catalog.ts', {
    './catalog-product': catalog, './api-base-url': { storefrontUrl: path => 'https://market.test' + path },
  }, { fetch: reply });
}

test('a flash sale requires an in-stock item, two valid prices and an unexpired discount of at least one percent', () => {
  const { activeOffers } = api();
  const now = Date.now();
  const base = { price: { amount: 80 }, compareAtPrice: { amount: 100 }, stock: { isInStock: true } };
  const rows = [
    {}, { price: 48 }, { stock: { isInStock: false } }, { price: 99.5 }, { price: null },
    { saleEndsAt: new Date(now).toISOString() }, { price: 110 }, { price: '99' },
  ].map((changes, id) => catalog.mapCatalogProduct({ ...base, ...changes, id: String(id) }));
  assert.deepEqual(Array.from(activeOffers(rows, now), item => item.id), ['1', '0', '7']);
});

test('deal pages send the campaign filter and advance using server pagination before filtering or deduplication', async () => {
  const calls = [];
  const product = { id: 'one', name: 'Item', status: 'active', images: ['/catalogue.webp'] };
  const { fetchHomePage } = api(async url => {
    calls.push(new URL(url));
    return Response.json({ data: { data: [product, product, { ...product, id: 'two', status: 'draft' }], totalPages: 3 } });
  });
  const page = await fetchHomePage({ page: 2, limit: 3, deals: true, campaign: 'a/b' });
  assert.equal(calls[0].pathname, '/products');
  assert.deepEqual(Object.fromEntries(calls[0].searchParams), {
    status: 'active', page: '2', limit: '3', sortBy: 'discount', sortOrder: 'desc',
    inStock: 'true', minDiscount: '1', campaignId: 'a/b',
  });
  assert.deepEqual(Array.from(page.items, p => p.image), ['/catalogue.webp']);
  assert.equal(page.hasNext, true);
  assert.equal((await fetchHomePage({ page: 3 })).hasNext, false);
});

test('campaign expiry follows the server clock and an absent campaign endpoint permits ordinary deals', async () => {
  const serverTime = '2030-01-01T00:00:00.000Z';
  const campaign = { id: 'sale', title: 'Flash sale', products: [], endsAt: serverTime };
  const { fetchHomeCampaign } = api(() => Promise.resolve(Response.json({ data: { serverTime, campaign } })));
  assert.equal(await fetchHomeCampaign(), null);
  campaign.endsAt = '2030-01-01T01:00:00.000Z';
  const active = await fetchHomeCampaign();
  assert.equal(active.deadline, Date.parse(campaign.endsAt));
  assert.ok(Math.abs(Date.now() + active.clockOffset - Date.parse(serverTime)) < 1000);
  assert.equal(await api(() => Promise.resolve(new Response(null, { status: 404 }))).fetchHomeCampaign(), null);
  await assert.rejects(api(() => Promise.resolve(new Response(null, { status: 503 }))).fetchHomeCampaign());
});

test('storefront browsing forwards catalogue filters and fetches only public data', async () => {
  const received = [];
  const { GET } = load('app/api/storefront/[...path]/route.ts',
    { '@/lib/api-base-url': { API_BASE_URL: 'https://market.test/api/v1' } }, {
      URL, Response, fetch: async (url, options) => {
        received.push({ url, options });
        return url.pathname.endsWith('/products') ? Response.json({ data: [] }) : new Response(null, { status: 404 });
      },
    });
  const request = new Request('https://shop.test/api/storefront/products?searchQuery=blender&campaignId=one&status=draft', {
    headers: { Cookie: 'shopper=session' },
  });
  const publicGet = (...path) => GET(request, { params: Promise.resolve({ path }) });
  assert.equal((await publicGet('products')).status, 200);
  assert.equal(received[0].url.searchParams.get('searchQuery'), 'blender');
  assert.equal(received[0].url.searchParams.get('campaignId'), 'one');
  assert.equal(received[0].url.searchParams.get('status'), 'active');
  assert.equal(new Headers(received[0].options.headers).has('cookie'), false);
  assert.equal((await publicGet('referrals', 'program')).status, 404);
  assert.equal((await (await publicGet('merchandising', 'home')).json()).data.campaign, null);
  assert.equal((await publicGet('ambassadors', 'me')).status, 404);
  assert.equal(received.length, 3);
});
