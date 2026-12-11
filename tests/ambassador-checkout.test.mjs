import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRequire } from 'node:module';
import { moduleAt } from './module-at.mjs';

const { hostedUrl, canPayOrder, settledPayment, rememberAttempt, lookupAttempt } = moduleAt(
  'lib/payment-state.ts'
);
const {
  referralMeter,
  codeHint,
  normalizeCode,
  withdrawalAmount,
  tierError,
  discounts,
  amountValue,
} = moduleAt('lib/referrals.ts');

test('checkout uses only HTTPS hosted Kora payment sessions', () => {
  assert.equal(
    hostedUrl('https://checkout.korapay.com/ref/pay'),
    'https://checkout.korapay.com/ref/pay'
  );
  for (const invalid of [
    undefined,
    '',
    '/checkout',
    'https://korapay.com.example.org/pay',
    'http://checkout.korapay.com',
    'https://x@checkout.korapay.com/',
    'https://checkout.korapay.com:8080/',
  ])
    assert.equal(hostedUrl(invalid), null);
});

test('only server-confirmed outcomes settle orders, including cancellation and refund', () => {
  for (const [status, paymentStatus, outcome] of [
    ['confirmed', 'completed', 'success'],
    ['refunded', 'completed', 'refunded'],
    ['cancelled', 'completed', 'cancelled'],
    ['confirmed', 'refunded', 'refunded'],
    ['payment_failed', 'pending', 'failed'],
    ['pending_payment', 'failed', 'failed'],
    ['pending_payment', 'processing', null],
    ['confirmed', 'pending', null],
    ['unknown', 'unknown', null],
  ])
    assert.equal(settledPayment({ status, paymentStatus }), outcome);
});

test('only unpaid, payable orders offer a new checkout attempt', () => {
  for (const [status, paymentStatus, payable] of [
    ['pending_payment', 'pending', true], ['pending_payment', 'processing', false],
    ['payment_failed', 'failed', true], ['shipped', 'failed', false],
    ['cancelled', 'pending', false], ['pending_payment', 'completed', false],
  ]) assert.equal(canPayOrder({ status, paymentStatus }), payable);
});

test('bank previews require a holder and must match the requested destination', async () => {
  let reply;
  let request;
  const { ambassadorApi } = moduleAt('lib/api-ambassador.ts', {
    require: path => path === './axios'
      ? { default: { request: async (config) => {
          request = config;
          return { data: { success: true, data: reply } };
        } } }
      : { normalizeApiError: error => error },
  });
  reply = { banks: [{ code: '058', name: 'Bank' }] };
  assert.equal((await ambassadorApi.banks()).banks[0].code, '058');
  reply = { banks: [{}] };
  await assert.rejects(ambassadorApi.banks(), /bank list/);
  const preview = () => ambassadorApi.resolveBank('ambassador', '058', '0000000001');
  for (const invalid of [null, {}, { accountName: ' ' }, { accountName: 'Holder', bankCode: '123' },
    { accountName: 'Holder', accountNumber: '******0002' }]) {
    reply = invalid;
    await assert.rejects(preview(), /verified/);
  }
  reply = { accountName: ' Holder ', bankCode: '058', accountNumber: '******0001' };
  assert.equal((await preview()).accountName, 'Holder');
  assert.equal(request.method, 'post');
  assert.equal(request.url, '/ambassadors/me/payout-account/resolve');
  await ambassadorApi.resolveBank('vendor', '058', '0000000001');
  assert.equal(request.url, '/vendor/application/bank-accounts/resolve');
});

test('reference-only callbacks resolve the right owner and order across reattempts', () => {
  const map = new Map();
  const storage = {
    setItem: (k, v) => map.set(k, v),
    getItem: (k) => map.get(k) ?? null,
    removeItem: (k) => map.delete(k),
  };
  const first = {
    orderId: 'first',
    customerId: 'shopper',
    reference: 'attempt-one',
  };
  rememberAttempt(storage, first);
  assert.equal(lookupAttempt(storage, '', '', 'shopper')?.orderId, 'first');
  assert.equal(lookupAttempt(storage, '', '', 'another-shopper'), undefined);
  rememberAttempt(storage, {
    ...first,
    orderId: 'second',
    reference: 'attempt-two',
  });
  assert.equal(
    lookupAttempt(storage, '', 'attempt-one', 'shopper').orderId,
    'first'
  );
  assert.equal(
    lookupAttempt(storage, 'second', 'attempt-one', 'shopper'),
    undefined
  );
  assert.equal(lookupAttempt(storage, '', 'attempt-one', 'other'), undefined);
  rememberAttempt(storage, { ...first, reference: 'retry' });
  assert.equal(lookupAttempt(storage, '', 'attempt-one', 'shopper'), undefined);
  assert.equal(
    lookupAttempt(storage, 'first', '', 'shopper').reference,
    'retry'
  );
  assert.equal(
    lookupAttempt(storage, '', 'attempt-two', 'shopper').orderId,
    'second'
  );
  assert.equal(
    lookupAttempt(storage, 'first', 'unknown', 'shopper'),
    undefined
  );
});

test('referral codes normalize and each advisory validation state has feedback', () => {
  assert.equal(normalizeCode('  aB32 '), 'AB32');
  for (const state of ['INVALID', 'OWN_CODE', 'ALREADY_USED', 'VALID'])
    assert.ok(codeHint({ state, ambassadorFirstName: null }));
  assert.equal(
    codeHint({ state: 'VALID', ambassadorFirstName: 'Ada' }),
    'Referred by Ada'
  );
});

test('split first-order and other discounts once and preserve legacy totals', () => {
  assert.deepEqual(
    { ...discounts(135, { eligible: true, discountTotal: 100 }) },
    { firstOrder: 100, other: 35 }
  );
  assert.deepEqual(
    { ...discounts(10, { eligible: false, discountTotal: 100 }) },
    { firstOrder: 0, other: 10 }
  );
  assert.deepEqual(
    { ...discounts(undefined, { eligible: true, discountTotal: 9.99 }) },
    { firstOrder: 9.99, other: 0 }
  );
  assert.equal(amountValue({ amount: 0 }), 0);
  assert.equal(amountValue(125.5), 125.5);
});

test('withdrawal respects current minimum, available hold and decimal precision', () => {
  assert.equal(withdrawalAmount('610.12', 600, 610.12), 610.12);
  for (const input of ['599.99', '610.13', '610.001', '-650', '6e2', ''])
    assert.equal(withdrawalAmount(input, 600, 610.12), null);
  assert.equal(withdrawalAmount('850', 600, 500 + 350), 850);
});

test('tier boundaries are ordered and reward plus discount fits each band', () => {
  const last = {
    maxPrice: null,
    additionalPrice: 0.3,
    ambassadorReward: 0.1,
    customerDiscount: 0.2,
  };
  assert.equal(tierError([{ ...last, maxPrice: 999.99 }, last]), null);
  assert.ok(tierError([]));
  assert.ok(tierError([last, last]));
  assert.ok(tierError([{ ...last, maxPrice: 99 }]));
  assert.ok(
    tierError([{ ...last, maxPrice: 100 }, { ...last, maxPrice: 80 }, last])
  );
  assert.ok(tierError([{ ...last, customerDiscount: 0.21 }]));
  assert.ok(tierError([{ ...last, customerDiscount: NaN }]));
});

test('association files only identify a configured release app', async () => {
  const apple = (env) =>
    moduleAt('app/.well-known/apple-app-site-association/route.ts', {
      process: { env },
    }).GET();
  const android = (env) =>
    moduleAt('app/.well-known/assetlinks.json/route.ts', {
      process: { env },
    }).GET();
  assert.equal(apple({}).status, 404);
  assert.equal(
    android({ EKIVAMART_ANDROID_SHA256_FINGERPRINTS: 'invalid' }).status,
    404
  );
  const { applinks } = await apple({
    EKIVAMART_APPLE_APP_ID_PREFIX: 'A123456789',
  }).json();
  assert.equal(applinks.details[0].appIDs[0], 'A123456789.com.ekivamart.app');
  assert.equal(applinks.details[0].components[0]['/'], '/signup');
  const hex = Array(32).fill('AB').join(':');
  const [entry] = await android({
    EKIVAMART_ANDROID_SHA256_FINGERPRINTS: hex.toLowerCase(),
  }).json();
  assert.equal(entry.target.sha256_cert_fingerprints[0], hex);
});

test('referral meter follows eligible spend and server savings only', () => {
  const unlock = {
    threshold: 12000,
    eligibleSubtotal: 8000,
    amountToUnlock: 4000,
    potentialDiscount: 600,
    unlocked: false,
  };
  const referral = { eligible: true, discountTotal: 0, reason: null, unlock };
  assert.equal(referralMeter(), null);
  assert.equal(referralMeter({ ...referral, unlock: null }), null);
  assert.equal(referralMeter({ ...referral, eligible: false }), null);
  assert.equal(referralMeter({ ...referral, unlock: { ...unlock, potentialDiscount: 0 } }), null);
  assert.deepEqual({ ...referralMeter(referral) }, {
    progress: 2 / 3, unlocked: false, potentialDiscount: 600, amountToUnlock: 4000,
  });
  const unlocked = { ...unlock, unlocked: true, threshold: 0, amountToUnlock: 0, potentialDiscount: 1200 };
  assert.deepEqual({ ...referralMeter({ ...referral, discountTotal: 1200, unlock: unlocked }) }, {
    progress: 1, unlocked: true, potentialDiscount: 1200, amountToUnlock: 0,
  });
});

test('price band updates omit a blank threshold and preserve an explicit zero', async () => {
  const requests = [];
  const { staffApi } = moduleAt('lib/api-ambassador.ts', {
    require: path => path === './axios'
      ? { default: { request: async ({ data }) => {
          requests.push(data);
          return { data: { success: true, data: {} } };
        } } }
      : { normalizeApiError: error => error },
  });
  const tiers = [{ maxPrice: null, additionalPrice: 100, ambassadorReward: 50, customerDiscount: 50 }];
  await staffApi.saveTiers(tiers);
  await staffApi.saveTiers(tiers, 0);
  await staffApi.saveTiers(tiers, 8250);
  assert.equal(Object.hasOwn(requests[0], 'unlockThreshold'), false);
  assert.equal(requests[1].unlockThreshold, 0);
  assert.equal(requests[2].unlockThreshold, 8250);
});

test('refunds respect the deadline and legacy orders without one', () => {
  const { canRequestRefund } = moduleAt('lib/refund-window.ts');
  const order = { status: 'delivered', refundStatus: 'none' };
  assert.equal(canRequestRefund(order), true);
  assert.equal(canRequestRefund({ ...order, returnDeadline: new Date(Date.now() - 1000).toISOString() }), false);
  assert.equal(canRequestRefund({ ...order, returnDeadline: new Date(Date.now() + 60000).toISOString() }), true);
  assert.equal(canRequestRefund({ ...order, refundStatus: 'requested' }), false);
});

test('late cart responses cannot replace newer selections or summary totals', () => {
  const require = createRequire(import.meta.url);
  const cart = moduleAt('lib/features/cart/cartSlice.ts', {
    require: path => path === '@reduxjs/toolkit' ? require(path) : {},
  });
  let state = cart.default(undefined, cart.fetchCart.pending('old'));
  state = cart.default(state, cart.fetchCart.pending('new'));
  state = cart.default(state, cart.fetchCart.fulfilled({ activeItems: [{ productId: 'item' }] }, 'new'));
  state = cart.default(state, cart.fetchCart.fulfilled({ activeItems: [] }, 'old'));
  assert.equal(state.activeItems.length, 1);
  state = cart.default(state, cart.fetchCartSummary.pending('old'));
  state = cart.default(state, cart.fetchCartSummary.pending('new'));
  state = cart.default(state, cart.fetchCartSummary.fulfilled({ total: 8800 }, 'new'));
  state = cart.default(state, cart.fetchCartSummary.fulfilled({ total: 10000 }, 'old'));
  assert.equal(state.summary.total, 8800);
});
