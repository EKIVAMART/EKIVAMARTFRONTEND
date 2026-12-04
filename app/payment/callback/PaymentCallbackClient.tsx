'use client';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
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
import { hostedUrl, lookupAttempt, settledPayment } from '@/lib/payment-state';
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
    'Your payment is still processing. If you sent a transfer, check its status here before trying another payment.',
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
    'KoraPay reported that this payment failed. You can retry on the same order.',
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
  const [checkCycle, setCheckCycle] = useState(0);
  const [busy, setBusy] = useState(false);
  const [starting, setStarting] = useState(false);
  const lock = useRef(false);
  const manual = useRef<() => void>(() => {});
  useEffect(() => {
    let active = true;
    let inFlight = false;
    let settled = false;
    let lastVerify = 0;
    let timer: ReturnType<typeof setTimeout>;
    const started = Date.now();
    async function check(manualCheck = false) {
      if (inFlight || settled || !active) return;
      inFlight = true;
      setBusy(true);
      clearTimeout(timer);
      const now = Date.now();
      const verify = now - lastVerify >= (manualCheck ? 10000 : 30000);
      let verified = false;
      let unstarted = false;
      let note = '';
      let fresh: OrderData | undefined;
      if (verify) {
        lastVerify = now;
        try {
          const res = await ordersApi.verifyPayment(id);
          if (res.success && res.data?.id === id) {
            fresh = res.data;
            verified = true;
          }
        } catch (e) {
          note = errorText(e);
          unstarted =
            !!e &&
            typeof e === 'object' &&
            'statusCode' in e &&
            e.statusCode === 400 &&
            /no payment has been started/i.test(note);
        }
      }
      if (!fresh && active) {
        try {
          const res = await ordersApi.getById(id);
          if (res.success && res.data?.id === id) fresh = res.data;
        } catch (e) {
          note ||= errorText(e);
        }
      }
      if (!active) return;
      if (fresh?.customerId && owner && fresh.customerId !== owner)
        fresh = undefined;
      inFlight = false;
      setBusy(false);
      if (fresh) setOrder(fresh);
      const terminal = fresh && settledPayment(fresh);
      const confirmed = terminal && (terminal !== 'failed' || verified);
      const state: Outcome = confirmed
        ? terminal
        : fresh && unstarted
          ? 'unstarted'
          : !fresh || (verify && !verified && !unstarted)
            ? 'unavailable'
            : 'pending';
      settled = Boolean(confirmed);
      setOutcome(state);
      setFeedback(state === 'unavailable' ? note : '');
      if (state === 'success') {
        dispatch(fetchCart());
        dispatch(fetchCartCount());
        dispatch(fetchCartSummary());
      }
      if (!confirmed && state !== 'unstarted' && Date.now() - started < 90000)
        timer = setTimeout(() => void check(), 5000);
    }
    manual.current = () => void check(true);
    const resume = () => {
      if (document.visibilityState === 'visible') manual.current();
    };
    const initial = setTimeout(() => void check(), 0);
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('online', resume);
    return () => {
      active = false;
      clearTimeout(initial);
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('online', resume);
    };
  }, [id, owner, dispatch, checkCycle]);
  async function retry() {
    if (lock.current) return;
    lock.current = true;
    setStarting(true);
    setInitFeedback('');
    setFeedback('');
    try {
      await startCheckoutPayment(id, owner);
    } catch (e) {
      setInitFeedback(errorText(e));
      setOutcome('checking');
      lock.current = false;
      setStarting(false);
      setCheckCycle((n) => n + 1);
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
          <Icon className="ek-outcome-icon" size={48} strokeWidth={1.8} aria-hidden="true" />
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
          {(outcome === 'failed' || outcome === 'unstarted') && (
            <button className="am-primary" disabled={starting} onClick={retry}>
              {outcome === 'failed' ? 'Retry payment' : 'Pay with KoraPay'}
            </button>
          )}
          {outcome === 'pending' && resumeUrl && (
            <a className="am-secondary" href={resumeUrl}>
              Return to KoraPay
            </a>
          )}
          {(outcome === 'pending' || outcome === 'unavailable') && (
            <button
              className="am-primary"
              disabled={busy || starting}
              onClick={() => manual.current()}
            >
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
  const startMessage =
    initError === 'limited'
      ? 'Too many payment attempts. Please wait before trying again.'
      : initError === 'unavailable'
        ? 'KoraPay checkout could not be opened. Your order was kept.'
        : '';
  const candidate = attempt?.orderId || (!reference ? orderId : '');
  const id = /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(candidate) ? candidate : '';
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
        ) : id ? (
          <PaymentResult
            key={owner + id}
            id={id}
            owner={owner}
            reference={attempt?.reference ?? ''}
            resumeUrl={hostedUrl(attempt?.checkoutUrl) ?? undefined}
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
