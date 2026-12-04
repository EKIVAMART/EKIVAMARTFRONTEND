export interface OrderState {
  status: string;
  paymentStatus: string;
}
export function canPayOrder(order: OrderState) {
  return (order.status === 'pending_payment' || order.status === 'payment_failed') &&
    (order.paymentStatus === 'pending' || order.paymentStatus === 'failed');
}

export function settledPayment(order: OrderState) {
  if (order.status === 'refunded' || order.paymentStatus === 'refunded')
    return 'refunded';
  if (order.status === 'cancelled') return 'cancelled';
  if (order.paymentStatus === 'completed') return 'success';
  if (order.paymentStatus === 'failed' || order.status === 'payment_failed')
    return 'failed';
  return null;
}

export function hostedUrl(input?: string) {
  if (!input) return null;
  try {
    const u = new URL(input);
    const validHost = ['korapay.com', 'kora.co'].some(
      (host) => u.hostname === host || u.hostname.endsWith('.' + host)
    );
    return u.protocol === 'https:' &&
      validHost &&
      !u.username &&
      !u.password &&
      !u.port
      ? u.href
      : null;
  } catch {
    return null;
  }
}

export const paymentStartMessages = {
  limited: 'Too many payment attempts. Please wait a few minutes.',
  mismatch: 'The payment amount or currency could not be verified. Contact support before trying again.',
  forbidden: 'Unable to start payment for this order.',
  unavailable: 'Could not open checkout. Check the status of your order before trying again.',
};

export function paymentStartError(error: unknown): keyof typeof paymentStartMessages {
  const detail = error as { statusCode?: number; message?: string } | null;
  if (detail?.statusCode === 429) return 'limited';
  if (detail?.statusCode === 403) return 'forbidden';
  if (detail?.statusCode === 400 && /amount|currency/i.test(detail.message ?? '')) return 'mismatch';
  return 'unavailable';
}

export interface CheckoutAttempt {
  orderId: string;
  customerId: string;
  reference: string;
  checkoutUrl?: string;
}
const prefix = 'ekivamart:checkout:';
export function rememberAttempt(storage: Storage, attempt: CheckoutAttempt) {
  const previous = lookupAttempt(
    storage,
    attempt.orderId,
    '',
    attempt.customerId
  );
  if (previous?.reference && previous.reference !== attempt.reference)
    storage.removeItem(prefix + 'reference:' + previous.reference);
  const json = JSON.stringify(attempt);
  storage.setItem(prefix + 'order:' + attempt.orderId, json);
  if (attempt.customerId)
    storage.setItem(prefix + 'latest:' + attempt.customerId, json);
  if (attempt.reference)
    storage.setItem(prefix + 'reference:' + attempt.reference, json);
}

export function lookupAttempt(
  storage: Storage,
  orderId: string,
  reference: string,
  customerId: string
): CheckoutAttempt | undefined {
  const key = reference
    ? 'reference:' + reference
    : orderId
      ? 'order:' + orderId
      : 'latest:' + customerId;
  try {
    const attempt: CheckoutAttempt | null = JSON.parse(
      storage.getItem(prefix + key) || 'null'
    );
    if (
      !attempt?.orderId ||
      (attempt.customerId && attempt.customerId !== customerId) ||
      (orderId && orderId !== attempt.orderId) ||
      (reference && reference !== attempt.reference)
    )
      return;
    return attempt;
  } catch {
    return;
  }
}
export const resultPath = (id: string) =>
  '/payment/callback?orderId=' + encodeURIComponent(id);
