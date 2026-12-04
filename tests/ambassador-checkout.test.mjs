import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

function moduleAt(path, globals = {}) {
  const source = readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  });
  const exports = {};
  runInNewContext(outputText, { exports, URL, Response, ...globals });
  return exports;
}
const { hostedUrl, settledPayment, rememberAttempt, lookupAttempt } = moduleAt(
  'lib/payment-state.ts'
);
const {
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
