'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  BadgeCheck,
  Ban,
  FileQuestionMark,
  Hourglass,
  LoaderCircle,
  OctagonAlert,
  ReceiptText,
  Undo2,
  WalletCards,
} from 'lucide-react';
import '@/components/checkout.css';
import { ordersApi, type OrderData } from '@/lib/api';
import { useAppDispatch, useAppSelector } from '@/lib/hooks';
import {
  fetchCart,
  fetchCartCount,
  fetchCartSummary,
} from '@/lib/features/cart/cartSlice';
import { startCheckoutPayment } from '@/lib/checkout-payment';
import { canPayOrder, hostedUrl, lookupAttempt, paymentStartError, paymentStartMessages, settledPayment } from '@/lib/payment-state';
import { deliveryCopy } from '@/lib/utils/delivery';
import { amountValue, money } from '@/lib/referrals';
import {
  DiscountRows,
  UnitPrice,
} from '@/components/ambassador/ReferralPrices';
import { errorText } from '@/components/ambassador/shared';
import { useHydrated } from '@/lib/hooks/use-hydrated';
import '@/components/ambassador/ambassador.css';

type Outcome =
  | NonNullable<ReturnType<typeof settledPayment>>
  | 'checking'
  | 'pending'
  | 'unavailable'
  | 'unstarted';
const copy: Record<Outcome, [string, string]> = {
  checking: [
    'Checking your payment',
    'We’re checking the order with EkivaMart.',
  ],
  pending: [
    'Payment pending',
    'Your payment is being confirmed. We will update your order as soon as the bank confirms it.',
  ],
  unavailable: [
    'Payment status unavailable',
    'We couldn’t confirm the outcome. Check again or open this order from your order history.',
  ],
  unstarted: [
    'Ready for payment',
    'Your order is reserved. You can continue to KoraPay to pay for this order.',
  ],
  success: [
    'Payment confirmed',
    'EkivaMart has confirmed payment for this order.',
  ],
  failed: [
    'Payment unsuccessful',
    'KoraPay reported that this payment failed.',
  ],
  cancelled: ['Order cancelled', 'This order has been cancelled.'],
  refunded: ['Payment refunded', 'This order is recorded as refunded.'],
};

function PaymentResult({
  id,
  reference,
  owner,
  resumeUrl,
  startMessage,
}: {
  id: string;
  reference: string;
  owner: string;
  resumeUrl?: string;
  startMessage: string;
}) {
  const dispatch = useAppDispatch();
  const [outcome, setOutcome] = useState<Outcome>('checking');
  const [order, setOrder] = useState<OrderData>();
  const [feedback, setFeedback] = useState('');
  const [initFeedback, setInitFeedback] = useState(startMessage);
  const [busy, setBusy] = useState(false);
  const [starting, setStarting] = useState(false);
  const lock = useRef(false);
  const checkNow = useRef<() => void>(() => {});

  useEffect(() => {
    let active = true;
    let inFlight = false;
    let settled = false;
    let lastVerification = -Infinity;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const started = Date.now();

    function orderMatches(order?: OrderData): order is OrderData {
      return order?.id === id && (!order.customerId || order.customerId === owner);
    }

    async function check(manual = false) {
      if (!active || inFlight || settled || lock.current) return;
      inFlight = true;
      clearTimeout(timer);
      setBusy(true);

      let fresh: OrderData | undefined;
      let verified = false;
      let unstarted = false;
      let feedback = '';
      const verify = Date.now() - lastVerification >= (manual ? 10000 : 30000);
      try {
        if (verify) {
          lastVerification = Date.now();
          try {
            const response = await ordersApi.verifyPayment(id);
            if (response?.success && orderMatches(response.data)) {
              fresh = response.data;
              verified = true;
            }
          } catch (error) {
            if (!active) return;
            const status = (error as { statusCode?: number } | null)?.statusCode;
            const message = errorText(error);
            if (status === 409) {
              window.location.replace('/orders/' + encodeURIComponent(id));
              return;
            }
            unstarted = status === 400 && /no payment has been started/i.test(message);
            if (status === 403 || (status === 400 && !unstarted)) {
              setOutcome('unavailable');
              setFeedback(status === 403
                ? 'Unable to verify this order.'
                : 'Payment details could not be verified. Contact support before trying again.');
              return;
            }
            feedback = status === 429 ? 'Too many attempts. Wait a few minutes.' : message;
          }
        }

        if (!fresh && active) {
          try {
            const response = await ordersApi.getById(id);
            if (response?.success && orderMatches(response.data)) fresh = response.data;
          } catch (error) {
            feedback ||= errorText(error);
          }
        }
        if (!active) return;

        if (fresh) setOrder(fresh);
        const result = fresh && settledPayment(fresh);
        const confirmed = result && (result !== 'failed' || verified);
        const next: Outcome = confirmed
          ? result
          : fresh && unstarted && canPayOrder(fresh)
            ? 'unstarted'
            : fresh && (!verify || verified)
              ? 'pending'
              : 'unavailable';
        settled = Boolean(confirmed);
        setOutcome(next);
        setFeedback(next === 'unavailable' ? feedback : '');
        if (next === 'success') {
          dispatch(fetchCart());
          dispatch(fetchCartCount());
          dispatch(fetchCartSummary());
        }
        if (!settled && next !== 'unstarted' && Date.now() - started < 90000) {
          timer = setTimeout(() => void check(), 5000);
        }
      } finally {
        inFlight = false;
        if (active) setBusy(false);
      }
    }

    checkNow.current = () => void check(true);
    const resume = () => {
      if (document.visibilityState === 'visible') void check();
    };
    if (startMessage) {
      setOutcome('unavailable');
    } else {
      timer = setTimeout(() => void check(), 0);
    }
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('online', resume);
    return () => {
      active = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('online', resume);
    };
  }, [id, owner, dispatch, startMessage]);
  async function retry() {
    if (lock.current) return;
    lock.current = true;
    setStarting(true);
    setInitFeedback('');
    setFeedback('');
    try {
      await startCheckoutPayment(id, owner);
    } catch (e) {
      setInitFeedback(paymentStartMessages[paymentStartError(e)]);
      if ((e as { statusCode?: number }).statusCode === 409)
        window.location.replace('/orders/' + encodeURIComponent(id));
      setOutcome('unavailable');
      lock.current = false;
      setStarting(false);
    }
  }
  const total = order && amountValue(order.totalAmount);
  const subtotal = amountValue(order?.subtotal);
  const deliveryFee = amountValue(order?.shippingCost);
  const tax = amountValue(order?.taxAmount);
  const transaction = order?.paymentIntentId || reference;
  const Icon = {
    checking: LoaderCircle,
    pending: Hourglass,
    unavailable: FileQuestionMark,
    unstarted: WalletCards,
    success: BadgeCheck,
    failed: OctagonAlert,
    cancelled: Ban,
    refunded: Undo2,
  }[outcome];
  return (
    <article
      className="ek-receipt"
      data-outcome={outcome}
      aria-live="polite"
      aria-busy={busy}
    >
      <div className="ek-receipt-mast">
        <span>
          <ReceiptText size={18} /> EkivaMart
        </span>
        <span>Payment details</span>
      </div>
      <div className="ek-receipt-body">
        <header className="ek-outcome">
          <Icon
            className="ek-outcome-icon"
            size={48}
            strokeWidth={1.8}
            aria-hidden="true"
          />
          <h1>{copy[outcome][0]}</h1>
          <p>{copy[outcome][1]}</p>
        </header>
        {initFeedback &&
          !['success', 'cancelled', 'refunded'].includes(outcome) && (
            <p role="alert" className="am-notice">
              {initFeedback}
            </p>
          )}
        {feedback && <p className="am-notice">{feedback}</p>}
        {order && (
          <dl className="ek-receipt-numbers">
            <div>
              <dt>Order number</dt>
              <dd>{order.orderNumber || id}</dd>
            </div>
            {transaction && outcome === 'success' && (
              <div>
                <dt>Payment reference</dt>
                <dd>{transaction}</dd>
              </div>
            )}
          </dl>
        )}
        {outcome === 'success' && order && (
          <>
            {order.items?.length > 0 && (
              <ul className="ek-receipt-items">
                {order.items.map((item) => (
                  <li key={item.id || item.productId} className="am-row">
                    <span>
                      {item.productName}{' '}
                      <small>Qty {item.quantity} · unit price</small>
                    </span>
                    <UnitPrice line={item} />
                  </li>
                ))}
              </ul>
            )}
            <div className="ek-costs">
              {subtotal !== undefined && (
                <div>
                  <span>Subtotal</span>
                  <b>{money(subtotal)}</b>
                </div>
              )}
              {deliveryFee !== undefined && (
                <div>
                  <span>Delivery fee</span>
                  <b>{money(deliveryFee)}</b>
                </div>
              )}
              {tax !== undefined && tax > 0 && (
                <div>
                  <span>Tax</span>
                  <b>{money(tax)}</b>
                </div>
              )}
              <DiscountRows
                total={order.discountAmount}
                referral={order.referral}
              />
            </div>
            {order.expectedDelivery && (
              <p>{deliveryCopy(order.expectedDelivery, 'paid')}</p>
            )}
          </>
        )}
        {total !== undefined && (
          <div className="ek-total">
            <span>Order total</span>
            <strong>{money(total)}</strong>
          </div>
        )}
        <div className="am-actions ek-receipt-actions">
          {((outcome === 'failed' && order && canPayOrder(order)) || outcome === 'unstarted') && (
            <button className="am-primary" disabled={starting} onClick={retry}>
              {outcome === 'failed' ? 'Retry payment' : 'Pay with KoraPay'}
            </button>
          )}
          {outcome === 'pending' && resumeUrl && (
            <a className="am-secondary" href={resumeUrl}>Return to KoraPay</a>
          )}
          {(outcome === 'pending' || outcome === 'unavailable') && (
            <button className="am-primary" disabled={busy || starting} onClick={() => checkNow.current()}>
              Check payment status
            </button>
          )}
          <Link
            className="am-secondary"
            href={'/orders/' + encodeURIComponent(id)}
          >
            View order
          </Link>
          <Link className="am-link" href="/orders">
            Order history
          </Link>
        </div>
      </div>
    </article>
  );
}

export function PaymentCallbackClient() {
  const query = useSearchParams();
  const router = useRouter();
  const signedIn = useAppSelector((s) => s.auth.isAuthenticated);
  const owner = useAppSelector((s) => s.auth.user?.id ?? '');
  const ready = useHydrated();
  const orderId =
    query.get('orderId') || query.get('order_id') || query.get('id') || '';
  const reference =
    query.get('reference') ||
    query.get('trxref') ||
    query.get('tx_ref') ||
    query.get('transaction_id') ||
    '';
  let attempt;
  if (ready && signedIn) {
    try {
      attempt = lookupAttempt(sessionStorage, orderId, reference, owner);
    } catch {
    }
  }
  const initError = query.get('init');
  const startMessage = initError && Object.hasOwn(paymentStartMessages, initError)
    ? paymentStartMessages[initError as keyof typeof paymentStartMessages] : '';
  const candidate = attempt?.orderId || (!reference ? orderId : '');
  const id = /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(candidate) ? candidate : '';
  useEffect(() => {
    if (ready && signedIn && owner && !id) router.replace('/orders');
  }, [ready, signedIn, owner, id, router]);
  return (
    <section className="am ek-payment-result">
      <div className="am-wrap">
        {!ready ? (
          <p role="status">Loading your order…</p>
        ) : !signedIn ? (
          <div className="am-panel am-stack">
            <h1>Sign in to check payment</h1>
            <p>Use the account that placed the order.</p>
            <div>
              <button
                className="am-primary"
                onClick={() =>
                  window.dispatchEvent(new Event('ekivamart:sign-in'))
                }
              >
                Sign in
              </button>
            </div>
          </div>
        ) : id && owner ? (
          <PaymentResult
            key={owner + id}
            id={id}
            owner={owner}
            reference={attempt?.reference ?? ''}
            resumeUrl={attempt?.customerId === owner ? hostedUrl(attempt?.checkoutUrl) ?? undefined : undefined}
            startMessage={startMessage}
          />
        ) : (
          <div className="am-panel am-stack">
            <h1>Find your payment</h1>
            <p>
              Open the order from your order history to check its payment
              status.
            </p>
            <div>
              <Link className="am-primary" href="/orders">
                View my orders
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
