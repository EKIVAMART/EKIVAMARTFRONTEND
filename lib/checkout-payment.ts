import { ordersApi } from './api';
import {
  hostedUrl,
  rememberAttempt,
  resultPath,
  settledPayment,
} from './payment-state';

export async function startCheckoutPayment(
  orderId: string,
  customerId: string,
  paymentMethod = 'kora_pay'
) {
  const res = await ordersApi.processPayment(orderId, { paymentMethod });
  if (!res?.success || !res.data)
    throw new Error(res?.message || 'Could not start payment.');
  const { order, payment, checkoutUrl, paymentUrl, paymentReference } =
    res.data;
  if (order?.id && order.id !== orderId)
    throw new Error('The payment response belongs to another order.');
  const reference = paymentReference || payment?.paymentReference || '';
  const url = hostedUrl(checkoutUrl || payment?.paymentUrl || paymentUrl);
  try {
    rememberAttempt(sessionStorage, {
      orderId,
      customerId: customerId || order?.customerId || '',
      reference,
      checkoutUrl: url ?? undefined,
    });
  } catch {
  }
  if (!url || (order && settledPayment(order) === 'success')) {
    window.location.replace(resultPath(orderId));
    return;
  }
  window.history.replaceState(null, '', resultPath(orderId));
  window.location.assign(url);
}
