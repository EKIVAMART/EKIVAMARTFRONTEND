import assert from 'node:assert/strict';
import test from 'node:test';
import { moduleAt } from './module-at.mjs';

const { normalizeApiError } = moduleAt('lib/api-error.ts');

const responseError = (status, data, headers = {}) => ({
  response: { status, data, headers },
  config: { url: '/auth/register?private=value', method: 'post', data: { password: 'never-log-this' } },
});

test('preserves the actual account conflict and request ID without request secrets', () => {
  const result = normalizeApiError(responseError(409, { message: 'Email already registered', code: 'EMAIL_EXISTS' }, { 'x-request-id': 'req-123' }));
  assert.equal(result.message, 'Email already registered');
  assert.equal(result.code, 'EMAIL_EXISTS');
  assert.equal(result.requestId, 'req-123');
  assert.equal(result.path, '/auth/register');
  assert.equal(result.method, 'POST');
  assert.doesNotMatch(JSON.stringify(result), /private|never-log-this/);
});

test('explains field-level validation when the server message is generic', () => {
  const result = normalizeApiError(responseError(422, { message: 'An unexpected error occurred', errors: [{ field: 'phoneNumber', message: 'Enter a valid phone number' }] }));
  assert.equal(result.message, 'Phone number: Enter a valid phone number');
});

test('supports map-shaped validation errors', () => {
  assert.equal(normalizeApiError(responseError(400, { errors: { email: ['Email is required'] } })).message, 'Email is required');
});

test('distinguishes offline, timeouts, and network failures with no response property', () => {
  assert.equal(normalizeApiError({ code: 'ERR_NETWORK' }, true).code, 'OFFLINE');
  assert.match(normalizeApiError({ code: 'ETIMEDOUT' }).message, /timed out/);
  assert.match(normalizeApiError({ code: 'ECONNABORTED' }).message, /timed out/);
  const network = normalizeApiError({ code: 'ERR_NETWORK', message: 'Network Error' });
  assert.match(network.message, /Check your connection/);
  assert.equal(network.statusCode, undefined);
});

test('does not mislabel client exceptions as HTTP 500', () => {
  const result = normalizeApiError(new Error('Invalid response format'));
  assert.equal(result.message, 'Something went wrong. Please try again.');
  assert.equal(result.statusCode, undefined);
  assert.equal(result.code, 'CLIENT_REQUEST_FAILED');
});

test('rate limits include a server-provided retry interval', () => {
  const result = normalizeApiError(responseError(429, {}, { 'retry-after': '45' }));
  assert.equal(result.retryAfter, 45);
  assert.match(result.message, /45 seconds/);
});

test('server failures keep diagnostics outside the customer message', () => {
  const result = normalizeApiError(responseError(503, {
    message: 'relation "referral_tiers" does not exist',
    errors: [{ field: 'internal', message: 'SQLSTATE 42P01' }],
  }, { 'x-correlation-id': 'trace-7' }));
  assert.equal(result.message, 'This service is temporarily unavailable. Please try again later.');
  assert.equal(result.statusCode, 503);
  assert.equal(result.requestId, 'trace-7');
  assert.equal(result.errors, undefined);
});

test('nested server errors retain their reason and code', () => {
  const result = normalizeApiError(responseError(400, { error: { code: 'REGISTRATION_PENDING', message: 'Please verify your email' } }));
  assert.equal(result.message, 'Please verify your email');
  assert.equal(result.code, 'REGISTRATION_PENDING');
});

test('missing endpoints show a customer message and retain the path for support', () => {
  for (const message of [
    undefined,
    'Route GET /api/v1/ambassadors/applications/me not found',
    'Cannot POST /api/v1/auth/register',
    'Request failed with status code 404',
  ]) {
    const result = normalizeApiError(responseError(404, { message }));
    assert.equal(result.message, 'This service is temporarily unavailable. Please try again later.');
    assert.equal(result.path, '/auth/register');
    assert.equal(result.statusCode, 404);
  }
  assert.equal(normalizeApiError(responseError(404, { message: 'Order not found' })).message, 'Order not found');
});

test('unknown failures can use the screen’s own fallback', () => {
  assert.equal(normalizeApiError(null, false, 'Couldn’t create your account.').message, 'Couldn’t create your account.');
});

test('a missing session asks the user to sign in again', () => {
  const result = normalizeApiError({
    response: { status: 401, data: { message: 'No token provided' } },
    config: { url: '/auth/sessions' },
  });
  assert.equal(result.message, 'Your session has expired. Please sign in again.');
  assert.equal(result.statusCode, 401);
});

test('keeps reasons and status when an API helper rethrows a normalized failure', () => {
  const first = normalizeApiError(responseError(409, { message: 'Email already registered', code: 'EMAIL_EXISTS' }));
  const second = normalizeApiError(first);
  assert.equal(second.message, first.message);
  assert.equal(second.statusCode, 409);
  assert.equal(second.code, 'EMAIL_EXISTS');
  assert.equal(second.path, '/auth/register');
  assert.equal(second.method, 'POST');
});

test('field errors take priority over an unhelpful validation summary', () => {
  assert.equal(normalizeApiError(responseError(422, { message: 'Validation failed', errors: { email: ['Enter a valid email'] } })).message, 'Email: Enter a valid email');
});

test('missing fields keep a useful label without showing the validation library wording', () => {
  const result = normalizeApiError(responseError(400, {
    errors: [{
      field: 'body.shippingAddress.phoneNumber',
      message: 'Invalid input: expected string, received undefined',
    }],
  }));
  assert.equal(result.message, 'Phone number is required');
});

test('checkout conflicts and closed returns retain the server status and message', () => {
  for (const [status, message] of [
    [409, 'Your referral discount has already been used. Please review your order total.'],
    [409, 'Insufficient stock'],
    [400, 'The return window for this order has closed'],
  ]) {
    const result = normalizeApiError(responseError(status, { message }));
    assert.equal(result.statusCode, status);
    assert.equal(result.message, message);
  }
});
