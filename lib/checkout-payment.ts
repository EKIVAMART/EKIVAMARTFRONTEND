import { ordersApi } from './api';
import {
  hostedUrl,
  lookupAttempt,
  rememberAttempt,
  resultPath,
  settledPayment,
} from './payment-state';

export async function startCheckoutPayment(
  orderId: string,
  customerId: string,
  paymentMethod = 'kora_pay'
) {
  try {
    const previous = lookupAttempt(sessionStorage, orderId, '', customerId);
    rememberAttempt(
      sessionStorage,
      previous ?? { orderId, customerId, reference: '' }
    );
  } catch {
  }
  const res = await ordersApi.processPayment(orderId, { paymentMethod });
  if (!res?.success || !res.data)
    throw new Error(res?.message || 'Could not start payment.');
  const { order, payment, checkoutUrl, paymentUrl, paymentReference } =
    res.data;
  if (order?.id && order.id !== orderId)
    throw new Error('The payment response belongs to another order.');
  const reference = payment?.paymentReference || paymentReference || '';
  const url = hostedUrl(payment?.paymentUrl || checkoutUrl || paymentUrl);
  try {
    rememberAttempt(sessionStorage, {
      orderId,
      customerId: customerId || order?.customerId || '',
      reference,
      checkoutUrl: url ?? undefined,
    });
  } catch {
  }
  if (order && settledPayment(order)) {
    window.location.replace(resultPath(orderId));
    return;
  }
  if (!url)
    throw new Error(
      'Could not open the payment page. Try again from your order.'
    );
  window.history.replaceState(null, '', resultPath(orderId));
  window.location.assign(url);
}
