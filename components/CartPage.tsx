'use client';
import { festiveSeason } from '@/lib/seasonal-theme';
import { SeasonCartArt } from '@/components/seasonal/SeasonalDetails';
import { startCheckoutPayment } from '@/lib/checkout-payment';
import { paymentStartError, paymentStartMessages, resultPath } from '@/lib/payment-state';
import { UnitPrice, DiscountRows, ReferralMeter } from '@/components/ambassador/ReferralPrices';
import './checkout.css';
import { amountValue, money } from '@/lib/referrals';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Trash2,
  Star,
  ChevronRight,
  Minus,
  Plus,
  ShoppingBag,
  CheckSquare,
  Square,
  Bookmark,
  ArrowLeft,
  ArrowRight,
  Package,
  MapPin,
  FileText,
  AlertTriangle,
  CreditCard,
  ShieldCheck,
  Loader2,
  Check,
  Truck,
  Info,
  ChevronDown,
  ChevronUp,
} from '@/components/ui/platform-icons';
import { motion, AnimatePresence } from 'framer-motion';
import Image from 'next/image';
import { useAppDispatch, useAppSelector } from '@/lib/hooks';
import {
  fetchCart,
  fetchCartCount,
  fetchCartSummary,
  updateCartItemQuantityApi,
  removeCartItemApi,
  selectCartItemApi,
  selectAllCartItemsApi,
  saveCartItemForLaterApi,
  moveSavedCartItemToCartApi,
  clearCartApi,
} from '@/lib/features/cart/cartSlice';
import {
  cartApi,
  ordersApi,
  userAddressApi,
  CartSummaryResponse,
  SavedAddressItem,
  OrderQuote,
} from '@/lib/api';
import { deliveryCopy, formatNaira } from '@/lib/utils/delivery';
import { DeliveryLocationPicker, LocationRequest } from '@/components/DeliveryLocationPicker';
import { AddressesTab } from '@/components/auth/AddressesTab';
import { locationError, refreshCoverage } from '@/lib/delivery-coverage';
import toast from 'react-hot-toast';

export default function CartPage() {
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);

  // Redux state
  const activeItems = useAppSelector((state) => state.cart.activeItems);
  const savedItems = useAppSelector((state) => state.cart.savedItems);
  const activeCount = useAppSelector((state) => state.cart.activeCount);
  const savedCount = useAppSelector((state) => state.cart.savedCount);

  const loading = useAppSelector((state) => state.cart.loading);

  // Local state
  const [activeTab, setActiveTab] = useState<'active' | 'saved'>('active');
  const [mounted, setMounted] = useState(false);
  const [showClearAllModal, setShowClearAllModal] = useState(false);
  const [showClearSelectedModal, setShowClearSelectedModal] = useState(false);

  const [isBreakdownExpanded, setIsBreakdownExpanded] = useState<boolean>(false);

  // Checkout flow state & Live Quote
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const checkoutHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (isCheckingOut) checkoutHeading.current?.focus();
  }, [isCheckingOut]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'kora_pay'>('kora_pay');
  const [quoteData, setQuoteData] = useState<OrderQuote | null>(null);
  const [loadingQuote, setLoadingQuote] = useState<boolean>(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  // Saved Addresses & Regional Tax state
  const [savedAddresses, setSavedAddresses] = useState<SavedAddressItem[]>([]);
  const [selectedSavedAddressId, setSelectedSavedAddressId] = useState<string | null>(null);
  const [useSavedAddress, setUseSavedAddress] = useState<boolean>(false);
  const [saveAddressToProfile, setSaveAddressToProfile] = useState<boolean>(false);
  const [loadingAddresses, setLoadingAddresses] = useState<boolean>(false);

  const [shippingAddress, setShippingAddress] = useState({
    fullName: '',
    addressLine1: '',
    addressLine2: '',
    lga: '',
    town: '',
    state: '',
    postalCode: '',
    country: 'Nigeria',
    phoneNumber: '',
  });
  const [guestRequest, setGuestRequest] = useState(false);
  const [checkoutNotes, setCheckoutNotes] = useState('');
  const selectedAddress = savedAddresses.find((address) => address.id === selectedSavedAddressId);
  const [editingAddress, setEditingAddress] = useState<SavedAddressItem | null>(null);
  const destination = (useSavedAddress && selectedAddress) || shippingAddress;
  const { state, lga = '', town = '' } = destination;
  const customerId = useAppSelector(state => state.auth.user?.id ?? '');
  const cartKey = JSON.stringify(activeItems.map(item => [item.productId, item.quantity, item.isSelected, item.product?.price]));
  const [priceRevision, setPriceRevision] = useState(0);
  const [conflict, setConflict] = useState('');
  const summaryKey = JSON.stringify([state, lga, town, cartKey, priceRevision, customerId]);
  const [priced, setPriced] = useState<{ key: string; data?: CartSummaryResponse; error?: string } | null>(null);
  const summary = priced?.key === summaryKey ? priced.data : undefined;
  const coverageError = (priced?.key === summaryKey && priced.error) || summary?.deliveryError ||
    (useSavedAddress && (!lga || !town) ? 'Please update your saved delivery location.' : null);
  useEffect(() => {
    if (!isAuthenticated) return;
    let current = true;
    const params = state && lga && town ? { state, lga, town } : state ? { state } : {};
    cartApi.getCartSummary(params).then(result => {
      if (!current) return;
      setPriced({ key: summaryKey, data: result.data });
      if (town && result.data?.deliveryError && locationError(result.data.deliveryError)) refreshCoverage();
    }).catch(error => {
      if (!current) return;
      if (town && locationError(error.message || '')) refreshCoverage();
      setPriced({ key: summaryKey, error: error.message || 'Could not calculate delivery.' });
    });
    return () => { current = false; };
  }, [state, lga, town, summaryKey, isAuthenticated]);

  const invalidateRejectedLocation = (message: string) => {
    if (!locationError(message)) return;
    setQuoteData(null);
    setQuoteError(message);
    refreshCoverage();
  };

  const orderAddress = () => {
    if ((useSavedAddress && !selectedAddress) || !state || !lga || !town ||
      !destination.fullName?.trim() || !destination.phoneNumber?.trim() || !destination.country?.trim()) return null;
    return {
      state, lga, town,
      fullName: destination.fullName.trim(),
      phoneNumber: destination.phoneNumber.trim(),
      country: destination.country.trim(),
      addressLine1: destination.addressLine1?.trim() || undefined,
      addressLine2: destination.addressLine2?.trim() || undefined,
      postalCode: destination.postalCode?.trim() || undefined,
    };
  };

  const placingOrder = useRef(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const loadSavedAddresses = async (silent = false, preferredId = selectedSavedAddressId) => {
    if (!silent) setLoadingAddresses(true);
    try {
      const res = await userAddressApi.list();
      if (res?.success) {
        let list: SavedAddressItem[] = [];
        if (Array.isArray(res.data)) {
          list = res.data;
        } else if (res.data && Array.isArray((res.data as any).items)) {
          list = (res.data as any).items;
        } else if (res.data && Array.isArray((res.data as any).data)) {
          list = (res.data as any).data;
        } else if (Array.isArray((res as any).items)) {
          list = (res as any).items;
        }

        setSavedAddresses(list);
        if (list.length > 0) {
          // Preserve currently selected address if still valid, else pick default
          const stillValid = list.find((a) => a.id === preferredId);
          const defaultAddr = stillValid || list.find((a) => a.isDefault) || list[0];
          setSelectedSavedAddressId(defaultAddr.id);
          setUseSavedAddress(true);

        } else {
          setUseSavedAddress(false);
          setSelectedSavedAddressId(null);
        }
      }
    } catch (err) {
      console.error('Failed to load saved addresses', err);
    } finally {
      setLoadingAddresses(false);
    }
  };

  // Fetch cart details on mount / auth state change
  useEffect(() => {
    if (mounted && isAuthenticated) {
      dispatch(fetchCart());
      dispatch(fetchCartSummary());
      void loadSavedAddresses(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, isAuthenticated, dispatch]);

  // Live order quote fetcher
  const fetchOrderQuote = async (isCurrent: () => boolean) => {
    const selected = activeItems.filter((item) => item.isSelected);
    if (selected.length === 0) {
      setQuoteData(null);
      return;
    }

    const address = orderAddress();
    if (!summary?.deliveryFeeCalculated || coverageError || !address) {
      setQuoteData(null);
      return;
    }

    setLoadingQuote(true);
    setQuoteError(null);

    try {
      const res = await ordersApi.getQuote({
        items: selected.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        shippingAddress: address,
      });

      if (!isCurrent()) return;
      if (res?.success && res.data) {
        setQuoteData(res.data);
        setQuoteError(null);
      } else {
        const errorMsg = res?.message || 'Failed to calculate quote for selected delivery state';
        setQuoteError(errorMsg);
      }
    } catch (err: any) {
      if (!isCurrent()) return;
      const backendMsg =
        err?.response?.data?.message || err?.message || 'Delivery route is not configured for this state';
      setQuoteError(backendMsg);
      if (locationError(backendMsg)) refreshCoverage();
    } finally {
      if (isCurrent()) setLoadingQuote(false);
    }
  };

  // Invalidate in-flight responses immediately when any quote input changes.
  useEffect(() => {
    let current = true;
    // Clear the external quote before the debounce so an old destination cannot be paid for.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setQuoteData(null);
    setQuoteError(null);
    setLoadingQuote(false);
    const timer = isCheckingOut ? setTimeout(() => {
      void fetchOrderQuote(() => current);
    }, 300) : undefined;
    return () => {
      current = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isCheckingOut,
    useSavedAddress,
    selectedSavedAddressId,
    savedAddresses,
    shippingAddress,
    activeItems,
    coverageError,
    summary,
  ]);

  if (!mounted) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-purple-300 border-t-purple-600 rounded-full animate-spin" />
          <p className="text-gray-500 font-medium">Loading your cart...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <section className="mx-auto flex max-w-xl flex-col items-center px-6 py-14 text-center">
        {festiveSeason ? <SeasonCartArt /> : <ShoppingBag size={30} className="mb-4 text-stone-600" aria-hidden="true" />}
        <h1 className="mb-2 text-3xl font-semibold">Your cart</h1>
        <p className="mb-6 text-stone-600">Sign in to see your items and continue to checkout.</p>
        <button type="button" className="ek-action" onClick={() => window.dispatchEvent(new Event('ekivamart:sign-in'))}>Sign in</button>
        <Link href="/categories/shop" className="mt-4 underline underline-offset-4">Continue shopping</Link>
        <button type="button" className="mt-4 text-sm underline" onClick={() => setGuestRequest(true)}>Request delivery to my area</button>
        {guestRequest && <LocationRequest close={() => setGuestRequest(false)}/>}
      </section>
    );
  }

  // Count helper functions
  const selectedCount = activeItems.filter((item) => item.isSelected).length;

  // Handler functions
  const handleQuantityChange = (productId: string, currentQty: number, delta: number, stock: number) => {
    const nextQty = currentQty + delta;
    if (nextQty < 1) return;
    if (nextQty > stock) {
      toast.error(`Cannot exceed available stock of ${stock} units`, { id: 'stock-limit' });
      return;
    }
    toast.promise(
      dispatch(updateCartItemQuantityApi({ productId, quantity: nextQty })).unwrap(),
      {
        loading: 'Updating quantity...',
        success: 'Quantity updated',
        error: 'Failed to update quantity',
      },
      { id: 'qty-toast' }
    );
  };

  const handleToggleSelect = (productId: string, currentSelected: boolean) => {
    toast.promise(
      dispatch(selectCartItemApi({ productId, isSelected: !currentSelected })).unwrap(),
      {
        loading: 'Updating selection...',
        success: 'Selection updated',
        error: 'Failed to update selection',
      },
      { id: 'select-toast' }
    );
  };

  const handleToggleSelectAll = () => {
    const allSelected = activeItems.every((item) => item.isSelected);
    toast.promise(
      dispatch(selectAllCartItemsApi(!allSelected)).unwrap(),
      {
        loading: 'Updating selection...',
        success: allSelected ? 'All unselected' : 'All selected',
        error: 'Failed to update selection',
      },
      { id: 'select-all-toast' }
    );
  };

  const handleSaveForLater = (productId: string) => {
    toast.promise(
      dispatch(saveCartItemForLaterApi(productId)).unwrap(),
      {
        loading: 'Saving for later...',
        success: 'Moved to Saved for Later',
        error: 'Failed to save for later',
      },
      { id: 'save-toast' }
    );
  };

  const handleMoveToCart = (productId: string) => {
    toast.promise(
      dispatch(moveSavedCartItemToCartApi(productId)).unwrap(),
      {
        loading: 'Moving to active cart...',
        success: 'Moved to Active Cart',
        error: 'Failed to move to active cart',
      },
      { id: 'move-toast' }
    );
  };

  const handleDeleteItem = (productId: string) => {
    dispatch(removeCartItemApi(productId));
  };

  const handleClearAll = () => {
    toast.promise(
      dispatch(clearCartApi(true)).unwrap(),
      {
        loading: 'Clearing cart...',
        success: 'Cart cleared successfully',
        error: 'Failed to clear cart',
      }
    );
    setShowClearAllModal(false);
  };

  const handleClearSelected = async () => {
    const selectedItems = activeItems.filter((item) => item.isSelected);
    if (selectedItems.length === 0) return;

    setShowClearSelectedModal(false);
    setIsProcessing(true);
    const deleteToast = toast.loading(`Removing ${selectedItems.length} selected items...`);

    try {
      await Promise.all(
        selectedItems.map((item) => dispatch(removeCartItemApi(item.productId)).unwrap())
      );
      toast.success('Selected items removed successfully', { id: deleteToast });
      dispatch(fetchCart());
      dispatch(fetchCartSummary());
    } catch (err: any) {
      toast.error('Failed to remove some selected items', { id: deleteToast });
      dispatch(fetchCart());
      dispatch(fetchCartSummary());
    } finally {
      setIsProcessing(false);
    }
  };

  // Checkout flow logic
  const handleProceedToCheckout = async () => {
    if (selectedCount === 0) {
      toast.error('Please select at least one item to checkout.');
      return;
    }

    setIsProcessing(true);
    const validateToast = toast.loading('Verifying items and stock...');

    try {
      const res = await cartApi.validateCart();

      if (!res?.success || !res.data?.isValid) {
        setIsProcessing(false);
        const errorMsg = res?.message || 'Some items have insufficient stock.';
        toast.error(errorMsg, { id: validateToast });
        if (res?.data?.errors && res.data.errors.length > 0) {
          res.data.errors.forEach((err: any) => {
            toast.error(`${err.productName}: Only ${err.availableStock} available (requested ${err.requestedQuantity})`, { duration: 5000 });
          });
        }
        return;
      }

      toast.success('Stock verified successfully!', { id: validateToast });

      setIsProcessing(false);

      setIsCheckingOut(true);
    } catch (err: any) {
      setIsProcessing(false);
      toast.error(err?.message || 'Cart validation failed. Please try again.', { id: validateToast });
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();

    if (placingOrder.current) return;
    if (!summary?.deliveryFeeCalculated || loadingAddresses || loadingQuote || !quoteData || quoteError || coverageError || isProcessing) {
      toast.error('Please complete your address and wait for a valid delivery quote.');
      return;
    }

    if (!paymentMethod) {
      toast.error('Please select a payment method.');
      return;
    }

    const address = orderAddress();
    if (!address) {
      toast.error('Please complete your delivery address.');
      return;
    }

    setConflict('');
    placingOrder.current = true;
    let reservedId: string | undefined;
    let submittedCheckout = false;
    setIsProcessing(true);
    const checkoutToast = toast.loading('Creating order & connecting to payment gateway...');
    try {
      if (!useSavedAddress && saveAddressToProfile) {
        await userAddressApi.create(address);
        setSaveAddressToProfile(false);
      }
      submittedCheckout = true;
      const res = await cartApi.checkout({ shippingAddress: address, notes: checkoutNotes });


      if (!res?.success || !res?.data) {
        setIsProcessing(false);
        invalidateRejectedLocation(res?.message || '');
        toast.error(res?.message || 'Checkout failed. Please try again.', { id: checkoutToast });
        return;
      }

      const createdOrder = res.data;
      const orderId = createdOrder.id || createdOrder.orderId || createdOrder.order?.id;
      if (!orderId) {
        toast.error('Your order was placed. Open your orders to check its payment.', { id: checkoutToast });
        window.location.replace('/orders?checkout=check');
        return;
      }
      reservedId = orderId;
      toast.loading('Opening KoraPay checkout…', { id: checkoutToast });
      await startCheckoutPayment(orderId, customerId, paymentMethod);
    } catch (err: unknown) {
      const message = err && typeof err === 'object' && 'message' in err ? String(err.message) : 'Checkout could not be completed.';
      if (reservedId) {
        const issue = paymentStartError(err);
        toast.error(paymentStartMessages[issue], { id: checkoutToast });
        if ((err as { statusCode?: number })?.statusCode === 409) {
          window.location.replace('/orders/' + encodeURIComponent(reservedId));
          return;
        }
        window.location.replace(resultPath(reservedId) + '&init=' + issue);
        return;
      }
      const status = err && typeof err === 'object' && 'statusCode' in err && typeof err.statusCode === 'number' ? err.statusCode : 0;
      if (submittedCheckout && status === 409) {
        setConflict(message);
        setQuoteData(null);
        setPriceRevision((revision) => revision + 1);
        void dispatch(fetchCart());
        toast.error(message, { id: checkoutToast });
        return;
      }
      if (submittedCheckout && (!status || status === 408 || status >= 500)) {
        window.location.replace('/orders?checkout=check');
        return;
      }
      invalidateRejectedLocation(message);
      toast.error(message, { id: checkoutToast });
    } finally {
      if (!reservedId) { placingOrder.current = false; setIsProcessing(false); }
    }
  };

  const getProductImage = (product: any) => {
    if (!product || !product.imageUrl) return '/brand/ekivamart-mark.svg';
    return product.imageUrl;
  };

  const activeItemsIsEmpty = activeItems.length === 0;
  const savedItemsIsEmpty = savedItems.length === 0;

  return (
    <div className="min-h-screen bg-slate-50/50 pb-20">
      {editingAddress && <div className="fixed inset-0 z-[100] grid place-items-center bg-black/50 p-4">
        <section role="dialog" aria-label="Update saved address" className="max-h-[90vh] overflow-auto rounded-xl bg-white p-5">
          <button type="button" onClick={() => setEditingAddress(null)} className="mb-2 underline">Close</button>
          <AddressesTab initialAddress={editingAddress} onCancel={() => setEditingAddress(null)} onSaved={() => { setEditingAddress(null); void loadSavedAddresses(false, editingAddress.id); }}/>
        </section>
      </div>}
      {/* 1. BREADCRUMBS */}
      <div className="border-b py-4 bg-white shadow-xs">
        <div className="mx-auto w-[95%] flex items-center gap-2 text-sm">
          <Link href="/" className="text-[#228b22] font-semibold hover:underline">
            Home
          </Link>
          <ChevronRight size={14} className="text-gray-400" />
          <span className="text-gray-600 font-medium">{isCheckingOut ? 'Checkout' : 'Your Cart'}</span>
        </div>
      </div>

      <main className={isCheckingOut ? 'ek-checkout-main' : 'mx-auto w-[95%] mt-10'}>
        {isCheckingOut ? (
            <div className="ek-checkout">
              <button
                type="button"
                className="ek-return"
                onClick={() => setIsCheckingOut(false)}
              >
                <ArrowLeft size={19} aria-hidden="true" /> Back to cart
              </button>
              <h1 tabIndex={-1} ref={checkoutHeading}>
                Checkout
              </h1>
              <form className="ek-checkout-layout" onSubmit={handlePlaceOrder}>
                <div className="ek-checkout-fields">
                  <section className="ek-form-section">
                    <div className="ek-section-title">
                      <MapPin size={21} />
                      <h2>Delivery details</h2>
                    </div>
                    {loadingAddresses ? (
                      /* Loading spinner while fetching saved addresses */
                      <div className="mb-4 bg-purple-50/40 border border-purple-100 rounded-2xl p-4 flex items-center gap-3">
                        <Loader2
                          size={18}
                          className="animate-spin text-purple-500 shrink-0"
                        />
                        <span className="text-xs text-purple-700 font-semibold">
                          Fetching your saved addresses…
                        </span>
                      </div>
                    ) : (
                      <>
                        {/* Saved Address / New Address Toggle — only shown when addresses exist */}
                        {savedAddresses.length > 0 && (
                          <div className="ek-address-switch">
                            <div role="group" aria-label="Choose shipping destination">
                              <button
                                type="button"
                                onClick={() => {
                                  setUseSavedAddress(true);
                                  const sel =
                                    savedAddresses.find(
                                      (a) => a.id === selectedSavedAddressId
                                    ) || savedAddresses[0];
                                  setSelectedSavedAddressId(sel.id);
                                  if (!sel.lga || !sel.town) setEditingAddress(sel);
                                }}
                                className={`py-2 px-3 text-xs font-bold rounded-xl transition border text-center flex items-center justify-center gap-1.5 ${
                                  useSavedAddress
                                    ? 'bg-gradient-to-r from-[#228b22] to-[#1c711c] text-white border-transparent shadow-xs'
                                    : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                                }`}
                              >
                                {useSavedAddress && <Check size={12} />}
                                Saved address ({savedAddresses.length})
                              </button>
                              <button
                                type="button"
                                onClick={() => setUseSavedAddress(false)}
                                className={`py-2 px-3 text-xs font-bold rounded-xl transition border text-center ${
                                  !useSavedAddress
                                    ? 'bg-gradient-to-r from-[#228b22] to-[#1c711c] text-white border-transparent shadow-xs'
                                    : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                                }`}
                              >
                                New address
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Saved Addresses Cards List — address fields hidden when a saved address is selected */}
                        {useSavedAddress && savedAddresses.length > 0 ? (
                          <div className="space-y-2 mb-4">
                            <div className="ek-address-list">
                              {savedAddresses.map((addr) => {
                                const isSelected = selectedSavedAddressId === addr.id;
                                const name =
                                  addr.fullName || (addr as any).name || 'Address';
                                const line1 =
                                  addr.addressLine1 ||
                                  (addr as any).street ||
                                  (addr as any).address ||
                                  '';
                                const phone =
                                  addr.phoneNumber ||
                                  (addr as any).phone ||
                                  (addr as any).phoneNumber;
                                return (
                                  <div
                                    key={addr.id}
                                    className="ek-address-option"
                                    role="group"
                                    aria-label={name}
                                  >
                                    <label>
                                      <input
                                        type="radio"
                                        name="shipping-destination"
                                        checked={isSelected}
                                        onChange={() => {
                                          setSelectedSavedAddressId(addr.id);
                                          if (!addr.lga || !addr.town)
                                            setEditingAddress(addr);
                                        }}
                                      />
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0 flex-1">
                                          <div className="flex items-center gap-2 flex-wrap">
                                            <span className="font-bold text-xs text-slate-800">
                                              {name}
                                            </span>

                                            {addr.isDefault && (
                                              <span className="ek-plain-label text-[9px] text-purple-800 font-bold">
                                                Default
                                              </span>
                                            )}
                                          </div>
                                          <p className="text-[11px] text-gray-600 mt-0.5 break-words font-medium">
                                            {line1}
                                            {addr.addressLine2
                                              ? `, ${addr.addressLine2}`
                                              : ''}
                                          </p>
                                          <p className="text-[11px] text-gray-500">
                                            {[
                                              addr.town || addr.city,
                                              addr.lga,
                                              addr.state,
                                            ]
                                              .filter(Boolean)
                                              .join(', ')}
                                            {addr.country ? ` • ${addr.country}` : ''}
                                            {phone ? ` • ${phone}` : ''}
                                          </p>
                                        </div>
                                      </div>
                                    </label>
                                    {(!addr.lga || !addr.town) && (
                                      <button
                                        type="button"
                                        className="underline"
                                        onClick={() => setEditingAddress(addr)}
                                      >
                                        Please update
                                      </button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ) : (
                          /* Custom Address Form — shown when no saved addresses, or user chose "Enter New Address" */
                          <div className="space-y-3">
                            <div>
                              <label
                                className="text-xs font-bold text-slate-600 block mb-1"
                                htmlFor="checkout-fullName"
                              >
                                Full Name *
                              </label>
                              <input
                                type="text"
                                required
                                id="checkout-fullName"
                                value={shippingAddress.fullName}
                                onChange={(e) =>
                                  setShippingAddress({
                                    ...shippingAddress,
                                    fullName: e.target.value,
                                  })
                                }
                                placeholder="Jane Doe"
                                className="w-full px-4 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[#228b22] focus:ring-2 focus:ring-[#228b22]/20 transition-all bg-slate-50/50"
                              />
                            </div>

                            <div>
                              <label
                                className="text-xs font-bold text-slate-600 block mb-1"
                                htmlFor="checkout-phoneNumber"
                              >
                                Phone Number *
                              </label>
                              <input
                                type="tel"
                                required
                                id="checkout-phoneNumber"
                                value={shippingAddress.phoneNumber}
                                onChange={(e) =>
                                  setShippingAddress({
                                    ...shippingAddress,
                                    phoneNumber: e.target.value,
                                  })
                                }
                                placeholder="+2348012345678"
                                className="w-full px-4 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[#228b22] focus:ring-2 focus:ring-[#228b22]/20 transition-all bg-slate-50/50"
                              />
                            </div>

                            <DeliveryLocationPicker
                              value={shippingAddress}
                              onChange={(next) =>
                                setShippingAddress((prev) => ({ ...prev, ...next }))
                              }
                              street={shippingAddress.addressLine1}
                              onStreet={(addressLine1) =>
                                setShippingAddress((prev) => ({ ...prev, addressLine1 }))
                              }
                            />
                            <div>
                              <label
                                className="text-xs font-bold text-slate-600 block mb-1"
                                htmlFor="checkout-addressLine2"
                              >
                                Address Line 2 (Optional)
                              </label>
                              <input
                                type="text"
                                id="checkout-addressLine2"
                                value={shippingAddress.addressLine2}
                                onChange={(e) =>
                                  setShippingAddress({
                                    ...shippingAddress,
                                    addressLine2: e.target.value,
                                  })
                                }
                                placeholder="Apartment 4B"
                                className="w-full px-4 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[#228b22] focus:ring-2 focus:ring-[#228b22]/20 transition-all bg-slate-50/50"
                              />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <label
                                  className="text-xs font-bold text-slate-600 block mb-1"
                                  htmlFor="checkout-postalCode"
                                >
                                  Postal Code (optional)
                                </label>
                                <input
                                  type="text"
                                  id="checkout-postalCode"
                                  value={shippingAddress.postalCode}
                                  onChange={(e) =>
                                    setShippingAddress({
                                      ...shippingAddress,
                                      postalCode: e.target.value,
                                    })
                                  }
                                  placeholder="105102"
                                  className="w-full px-4 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[#228b22] focus:ring-2 focus:ring-[#228b22]/20 transition-all bg-slate-50/50"
                                />
                              </div>
                              <div>
                                <label
                                  className="text-xs font-bold text-slate-600 block mb-1"
                                  htmlFor="checkout-country"
                                >
                                  Country *
                                </label>
                                <input
                                  type="text"
                                  required
                                  id="checkout-country"
                                  value={shippingAddress.country}
                                  onChange={(e) =>
                                    setShippingAddress({
                                      ...shippingAddress,
                                      country: e.target.value,
                                    })
                                  }
                                  className="w-full px-4 py-2.5 text-sm border border-gray-200 rounded-xl bg-gray-100 text-gray-500 focus:outline-none"
                                />
                              </div>
                            </div>

                            {/* Checkbox: Save Address to Profile */}
                            <label className="flex items-center gap-2 pt-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={saveAddressToProfile}
                                onChange={(e) =>
                                  setSaveAddressToProfile(e.target.checked)
                                }
                                className="w-4 h-4 text-[#228b22] rounded border-gray-300 focus:ring-[#228b22]"
                              />
                              <span className="text-xs text-gray-700 font-medium">
                                Save this address to my profile for future checkouts
                              </span>
                            </label>
                          </div>
                        )}
                      </>
                    )}

                    <label className="ek-order-note">
                      Delivery note <span>(optional)</span>
                      <input
                        value={checkoutNotes}
                        onChange={(e) => setCheckoutNotes(e.target.value)}
                        placeholder="e.g. Call when you arrive"
                      />
                    </label>
                    {/* Quote Loading Indicator */}
                    {loadingQuote && (
                      <div className="p-3 bg-purple-50/50 rounded-xl border border-purple-100 flex items-center gap-2 text-xs text-purple-700 font-semibold">
                        <Loader2 size={14} className="animate-spin text-purple-600" />
                        Calculating live delivery fee...
                      </div>
                    )}

                    {/* Route or Quote Error Alert */}
                    {(quoteError || coverageError) && (
                      <div className="p-3.5 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-700 flex items-start gap-2.5">
                        <AlertTriangle
                          size={16}
                          className="text-red-500 shrink-0 mt-0.5"
                        />
                        <div>
                          <p className="font-bold">Delivery Unavailable</p>
                          {useSavedAddress && selectedAddress && (
                            <button
                              type="button"
                              className="underline"
                              onClick={() => setEditingAddress(selectedAddress)}
                            >
                              Update saved address
                            </button>
                          )}
                          <p className="mt-0.5 leading-relaxed">
                            {coverageError || quoteError}
                          </p>
                          <p className="text-[11px] text-red-600 mt-1 font-semibold">
                            For a missing route, please contact support. Otherwise, choose
                            a listed delivery town.
                          </p>
                        </div>
                      </div>
                    )}

                    {quoteData?.expectedDelivery && !quoteError && (
                      <p className="ek-delivery-estimate">
                        <Truck size={18} />
                        {deliveryCopy(quoteData.expectedDelivery, 'quote')}
                      </p>
                    )}
                  </section>
                  <section className="ek-form-section">
                    <div className="ek-section-title">
                      <CreditCard size={21} />
                      <h2>Payment method</h2>
                    </div>
                    <label className="ek-provider">
                      <Image src="/brand/kora-mark.png" width={24} height={24} alt="" className="ek-provider-mark" />
                      <span>
                        <strong>KoraPay</strong>
                        <small>
                          Choose your payment option on KoraPay after placing your order.
                        </small>
                      </span>
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="kora_pay"
                        checked={paymentMethod === 'kora_pay'}
                        onChange={() => setPaymentMethod('kora_pay')}
                      />
                    </label>
                  </section>
                </div>
                <aside className="ek-invoice">
                  <div className="ek-invoice-top">
                    <ShoppingBag size={18} />
                    <span>Order summary</span>
                  </div>
                  <div className="ek-invoice-body">
                    <h2>Your order</h2>
                    <ul className="ek-items">
                      {activeItems
                        .filter((item) => item.isSelected && item.product)
                        .map((item) => {
                          const product = item.product!;
                          const line =
                            quoteData?.items.find(
                              (row) => row.productId === item.productId
                            ) ?? item;
                          return (
                            <li key={item.productId}>
                              <span className="ek-item-thumb">
                                <Image
                                  src={getProductImage(product)}
                                  alt=""
                                  fill
                                  sizes="50px"
                                  loading="eager"
                                  className="object-contain"
                                />
                              </span>
                              <span>
                                <strong>{product.name}</strong>
                                <small>Qty {item.quantity}</small>
                              </span>
                              <span className="ek-item-price">
                                <UnitPrice line={line} fallback={product.price} />
                                <small>each</small>
                              </span>
                            </li>
                          );
                        })}
                    </ul>
                    {conflict && <p role="alert" className="mb-3 text-sm text-amber-900">{conflict}</p>}
                    <div className="ek-costs">
                      <div>
                        <span>Subtotal</span>
                        <b>{money(quoteData?.subtotal ?? summary?.subtotal ?? 0)}</b>
                      </div>
                      <div>
                        <span>Delivery fee</span>
                        <b>
                          {quoteData
                            ? money(quoteData.deliveryFee ?? quoteData.shippingCost)
                            : summary?.deliveryFeeCalculated
                              ? money(summary.deliveryFee ?? summary.shipping)
                              : 'Awaiting address'}
                        </b>
                      </div>
                      <DiscountRows
                        referral={quoteData ? quoteData.referral : summary?.referral}
                        total={
                          quoteData ? quoteData.discountAmount : summary?.discountTotal ?? summary?.discountAmount
                        }
                      />
                    </div>
                    <div className="ek-total">
                      <span>Order total</span>
                      <strong>{quoteData ? money(quoteData.total) : conflict ? '—' : money(summary?.total ?? 0)}</strong>
                    </div>
                    <button
                      type="submit"
                      className="ek-pay"
                      disabled={
                        !summary?.deliveryFeeCalculated ||
                        isProcessing ||
                        loadingAddresses ||
                        loadingQuote ||
                        !quoteData ||
                        Boolean(quoteError || coverageError)
                      }
                    >
                      {isProcessing ? 'Opening checkout…' : 'Place order & pay'}
                      <ArrowRight size={18} />
                    </button>
                    <p className="ek-provider-note">
                      <ShieldCheck size={14} />
                      Payment processed by KoraPay
                    </p>
                  </div>
                </aside>
              </form>
            </div>
        ) : (<>
        <section className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">Your Shopping Cart</h1>
            {festiveSeason && <p className="season-cart-note">Warm wishes as you shop this season.</p>}
            <p className="text-gray-500 font-medium mt-1">
              Manage your selected items, save for later, and checkout securely.
            </p>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap gap-3">
            <Link
              href="/orders"
              className="px-4 py-2 bg-white border border-purple-200 text-purple-700 hover:bg-purple-50 font-bold rounded-xl transition text-sm flex items-center gap-2 shadow-sm"
            >
              <Package size={16} />
              View Orders
            </Link>

            {selectedCount > 1 && activeTab === 'active' && (
              <button
                onClick={() => setShowClearSelectedModal(true)}
                className="px-4 py-2 border border-red-200 text-red-600 hover:bg-red-50 font-bold rounded-xl transition text-sm flex items-center gap-2"
              >
                <Trash2 size={16} />
                Clear Selected ({selectedCount})
              </button>
            )}

            {(!activeItemsIsEmpty || !savedItemsIsEmpty) && (
              <button
                onClick={() => setShowClearAllModal(true)}
                className="px-4 py-2 bg-red-50 text-red-600 hover:bg-red-100 border border-red-100 font-bold rounded-xl transition text-sm flex items-center gap-2"
              >
                <Trash2 size={16} />
                Clear All Cart
              </button>
            )}
          </div>
        </section>

        {/* 2. SECTION TABS */}
        <div className="flex border-b border-gray-200 mb-8 w-full bg-white rounded-t-2xl p-2 shadow-xs gap-2">
          <button
            onClick={() => {
              setActiveTab('active');
              setIsCheckingOut(false);
            }}
            className={`flex-1 md:flex-initial px-6 py-3 rounded-xl text-sm font-bold transition flex items-center justify-center gap-2 ${
              activeTab === 'active'
                ? 'bg-gradient-to-r from-[#228b22] to-[#1c711c] text-white shadow-md'
                : 'text-gray-500 hover:text-slate-700 hover:bg-gray-50'
            }`}
          >
            <ShoppingBag size={18} />
            <span>Active Items</span>
            <span
              className="ek-plain-label text-xs font-semibold tabular-nums"
            >
              {activeCount}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('saved')}
            className={`flex-1 md:flex-initial px-6 py-3 rounded-xl text-sm font-bold transition flex items-center justify-center gap-2 ${
              activeTab === 'saved'
                ? 'bg-gradient-to-r from-[#228b22] to-[#1c711c] text-white shadow-md'
                : 'text-gray-500 hover:text-slate-700 hover:bg-gray-50'
            }`}
          >
            <Bookmark size={18} />
            <span>Saved For Later</span>
            <span
              className="ek-plain-label text-xs font-semibold tabular-nums"
            >
              {savedCount}
            </span>
          </button>
        </div>

        {/* 3. ACTIVE ITEMS VIEW */}
        {activeTab === 'active' && (
          <div className="flex flex-col lg:flex-row gap-8 items-start">
            {/* Left Column: Items List */}
            <div className="flex-[2] w-full">
              {activeItemsIsEmpty ? (
                <div className="bg-white rounded-3xl p-12 text-center shadow-xs border border-gray-100">
                  {festiveSeason ? <SeasonCartArt /> : <ShoppingBag size={48} className="mx-auto text-gray-300 mb-4" />}
                  <h3 className="text-xl font-bold text-slate-800">Your active cart is empty</h3>
                  <p className="text-gray-400 text-sm mt-1 mb-6">{festiveSeason ? 'Find a little something for someone you love.' : 'Explore our special catalog and add products.'}</p>
                  <Link
                    href="/"
                    className="inline-flex bg-gradient-to-r from-[#228b22] to-[#1c711c] text-white px-6 py-2.5 rounded-xl font-bold shadow-md hover:opacity-90 transition"
                  >
                    Go Shop
                  </Link>
                </div>
              ) : (
                <div className="bg-white rounded-3xl shadow-xs overflow-hidden border border-gray-100">
                  {/* Table Header */}
                  <div className="hidden md:grid grid-cols-[auto_3fr_1.2fr_1.5fr_1fr_auto] items-center bg-gray-50 px-6 py-4 border-b border-gray-100 text-xs font-extrabold uppercase text-slate-500 tracking-wider">
                    {/* Check All */}
                    <button onClick={handleToggleSelectAll} className="mr-3 text-purple-600 hover:scale-105 transition-transform" aria-label="Toggle select all">
                      {activeItems.every((item) => item.isSelected) ? (
                        <CheckSquare size={20} className="fill-purple-100" />
                      ) : (
                        <Square size={20} />
                      )}
                    </button>
                    <div>Product</div>
                    <div className="text-center">Price</div>
                    <div className="text-center">Quantity</div>
                    <div className="text-center">Subtotal</div>
                    <div className="text-right">Remove</div>
                  </div>

                  {/* Items list */}
                  <div className="divide-y divide-gray-100">
                    <AnimatePresence initial={false}>
                      {activeItems.map((item) => {
                        const product = item.product;
                        if (!product) return null;
                        const line = quoteData?.items.find(row => row.productId === item.productId) ?? item;
                        const priceVal = amountValue(line.unitPrice) ?? product.price;

                        return (
                          <motion.div
                            key={item.productId}
                            initial={{ opacity: 0, y: 15 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, x: -30 }}
                            className="grid grid-cols-1 md:grid-cols-[auto_3fr_1.2fr_1.5fr_1fr_auto] items-center p-5 md:p-6 gap-4 md:gap-0 hover:bg-slate-50/50 transition-colors"
                          >
                            {/* Checkbox */}
                            <div className="flex md:block items-center justify-between border-b md:border-b-0 pb-3 md:pb-0">
                              <span className="md:hidden text-xs font-bold text-gray-400">Select Item</span>
                              <button
                                onClick={() => handleToggleSelect(item.productId, item.isSelected)}
                                className="text-purple-600 hover:scale-105 transition-transform"
                              >
                                {item.isSelected ? (
                                  <CheckSquare size={22} className="fill-purple-100" />
                                ) : (
                                  <Square size={22} />
                                )}
                              </button>
                            </div>

                            {/* Product Info */}
                            <div className="flex items-center gap-4">
                              <Link href={`/products/${item.productId}`} className="relative w-20 h-20 border border-gray-100 rounded-2xl overflow-hidden bg-white p-2 hover:opacity-90 transition-opacity flex-shrink-0">
                                <Image
                                  src={getProductImage(product)}
                                  alt={product.name}
                                  fill
                                  sizes="80px"
                                  className="object-contain p-1"
                                />
                              </Link>
                              <div className="min-w-0 flex-1">
                                <Link href={`/products/${item.productId}`}>
                                  <h4 className="text-sm md:text-base font-bold text-slate-800 hover:text-[#228b22] cursor-pointer whitespace-normal break-words leading-tight">
                                    {product.name}
                                  </h4>
                                </Link>
                                {item.notes && (
                                  <div className="mt-1 bg-purple-50 text-[#228b22] text-xs px-2.5 py-1 rounded-lg border border-purple-100 inline-flex items-center gap-1">
                                    <FileText size={12} />
                                    <span className="font-semibold italic">Note: {item.notes}</span>
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Price */}
                            <div className="flex md:block justify-between items-center text-center">
                              <span className="md:hidden text-xs font-bold text-gray-400">Price</span>
                              <span className="font-bold text-slate-700">
                                <UnitPrice line={line} fallback={product.price}/>
                              </span>
                            </div>

                            {/* Quantity */}
                            <div className="flex md:flex-col justify-between items-center gap-1.5">
                              <span className="md:hidden text-xs font-bold text-gray-400">Quantity</span>
                              <div className="flex flex-col items-center">
                                <div className="flex items-center border border-gray-200 rounded-xl px-2 py-1 bg-white shadow-inner">
                                  <button
                                    onClick={() =>
                                      handleQuantityChange(item.productId, item.quantity, -1, product.stock)
                                    }
                                    className="p-1 text-gray-400 hover:text-red-500 transition-colors"
                                  >
                                    <Minus size={14} />
                                  </button>
                                  <span className="px-3.5 font-bold text-sm text-slate-800">
                                    {item.quantity}
                                  </span>
                                  <button
                                    onClick={() =>
                                      handleQuantityChange(item.productId, item.quantity, 1, product.stock)
                                    }
                                    className="p-1 text-gray-400 hover:text-[#228b22] transition-colors"
                                  >
                                    <Plus size={14} />
                                  </button>
                                </div>
                                <span className="text-[10px] text-gray-400 mt-1 font-bold">
                                  Stock: {product.stock}
                                </span>
                              </div>
                            </div>

                            {/* Subtotal */}
                            <div className="flex md:block justify-between items-center text-center">
                              <span className="md:hidden text-xs font-bold text-gray-400">Subtotal</span>
                              <span className="font-extrabold text-[#228b22]">
                                ₦{(priceVal * item.quantity).toLocaleString()}
                              </span>
                            </div>

                            {/* Action Buttons (Save/Delete) */}
                            <div className="flex justify-end gap-2 border-t md:border-t-0 pt-3 md:pt-0">
                              <button
                                onClick={() => handleSaveForLater(item.productId)}
                                className="p-2 text-gray-400 hover:text-purple-600 hover:bg-purple-50 rounded-xl transition"
                                title="Save for Later"
                              >
                                <Bookmark size={18} />
                              </button>
                              <button
                                onClick={() => handleDeleteItem(item.productId)}
                                className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition"
                                title="Remove item"
                              >
                                <Trash2 size={18} />
                              </button>
                            </div>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </div>
                </div>
              )}
            </div>

            {/* Right Column: Summary & Checkout Forms */}
            <div className="flex-1 w-full lg:sticky lg:top-24">
                <div className="ek-cart-summary bg-white rounded-3xl p-6 shadow-xs border border-gray-100">
                  <h2 className="ek-cart-summary-heading"><ShoppingBag size={19}/>Order summary</h2>

                  {/* Destination State Picker */}
                  <div className="mb-5 bg-purple-50/50 p-3.5 rounded-2xl border border-purple-100">
                    <DeliveryLocationPicker preserveSaved={useSavedAddress} value={{ state, lga, town }} onChange={next => {
                      setUseSavedAddress(false);
                      setShippingAddress(prev => ({ ...prev, ...next }));
                    }}/>
                    {useSavedAddress && selectedAddress && (!lga || !town || coverageError) && <button type="button" className="mt-2 underline" onClick={() => setEditingAddress(selectedAddress)}>Please update saved address</button>}
                    {/* Delivery Route Error Banner */}
                    {coverageError && (
                      <div className="mt-2.5 p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-start gap-2">
                        <AlertTriangle size={14} className="text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold">{coverageError}</p>
                          <p className="text-[11px] text-amber-700 mt-0.5">
                            If a delivery route is missing, please contact support.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {summary ? (
                    <div className="space-y-3.5">
                      <div className="flex justify-between text-gray-600 text-sm font-medium">
                        <span>Subtotal</span>
                        <span className="font-bold text-slate-800">
                          ₦{summary.subtotal.toLocaleString()}
                        </span>
                      </div>
                      {selectedCount > 0 && <ReferralMeter referral={summary.referral} />}
                      <DiscountRows
                        referral={summary.referral}
                        total={summary.discountTotal ?? summary.discountAmount}
                      />

                      {/* Dynamic Delivery Row */}
                      <div className="flex justify-between text-gray-600 text-sm font-medium items-center">
                        <span className="flex items-center gap-1.5">
                          <Truck size={15} className="text-[#228b22]" />
                          Delivery
                        </span>
                        <span className="font-bold text-slate-800">
                          {summary.deliveryFeeCalculated ? (
                            `₦${(summary.deliveryFee ?? summary.shipping).toLocaleString()}`
                          ) : (
                            <span className="ek-plain-label text-purple-600 text-xs font-semibold">
                              Calculated at checkout
                            </span>
                          )}
                        </span>
                      </div>

                      {/* Expandable Breakdown Accordion */}
                      {summary.deliveryFeeCalculated && summary.deliveryBreakdown && (
                        <div className="border border-purple-100 bg-purple-50/40 rounded-xl overflow-hidden text-xs transition">
                          <button
                            type="button"
                            onClick={() => setIsBreakdownExpanded(!isBreakdownExpanded)}
                            className="w-full px-3 py-2 flex items-center justify-between text-purple-800 font-bold hover:bg-purple-100/60 transition text-left"
                          >
                            <span className="flex items-center gap-1.5 text-[11px]">
                              <Info size={13} className="text-purple-600" />
                              How is this calculated?
                            </span>
                            {isBreakdownExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          </button>
                          {isBreakdownExpanded && (
                            <div className="px-3 pb-3 pt-1 space-y-1.5 text-slate-600 border-t border-purple-100 text-[11px]">
                              <div className="flex justify-between">
                                <span className="text-gray-500">Destination:</span>
                                <span className="font-bold text-slate-800">{summary.deliveryBreakdown.customerState}</span>
                              </div>
                              {summary.deliveryBreakdown.originStates?.length > 0 && (
                                <div className="flex justify-between">
                                  <span className="text-gray-500">Ships from:</span>
                                  <span className="font-semibold text-slate-700">
                                    {summary.deliveryBreakdown.originStates.join(', ')}
                                  </span>
                                </div>
                              )}
                              <p className="flex justify-between"><span>Shipping from other states {summary.deliveryBreakdown.externalOrigin && `(${summary.deliveryBreakdown.externalOrigin})`}</span>{formatNaira(summary.deliveryBreakdown.externalFee)}</p>
                              <p className="flex justify-between"><span>Delivery to {summary.deliveryBreakdown.customerTown}</span>{formatNaira(summary.deliveryBreakdown.internalFee)}</p>
                              {summary.deliveryBreakdown.quantityCharge > 0 && <p className="flex justify-between"><span>Extra items ({summary.deliveryBreakdown.extraQuantity})</span>{formatNaira(summary.deliveryBreakdown.quantityCharge)}</p>}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Total */}
                      <div className="border-t border-dashed pt-3.5 flex justify-between items-center">
                        <span className="font-bold text-slate-800">
                          {summary.deliveryFeeCalculated === false ? 'Estimated total' : 'Total'}
                        </span>
                        <span className="text-2xl font-extrabold text-[#228b22]">
                          ₦{summary.total.toLocaleString()}
                        </span>
                      </div>

                      {/* Expected Delivery Estimate Callout */}
                      {summary.expectedDelivery && (
                        <div className="mt-3 bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-200/80 rounded-2xl p-3 flex items-start gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-purple-100 text-[#228b22] flex items-center justify-center shrink-0">
                            <Truck size={16} />
                          </div>
                          <div className="flex-1 text-xs">
                            <p className="font-bold text-purple-950">
                              {deliveryCopy(summary.expectedDelivery, 'quote')}
                            </p>
                            <p className="text-[11px] text-purple-700 mt-0.5">
                              Within {summary.expectedDelivery.maxWorkingDays} working days of processing.
                              {summary.expectedDelivery.isInterState && (
                                <span className="ek-plain-label ml-1.5 inline-block text-purple-900 font-bold text-[10px]">
                                  Inter-state
                                </span>
                              )}
                            </p>
                            <p className="text-[10px] text-gray-500 mt-1 italic">
                              💡 Order before 3:00 PM on a working day for fastest dispatch.
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="py-6 text-center text-sm text-gray-400 italic">
                      Select items to calculate checkout totals.
                    </div>
                  )}

                  <button
                    onClick={handleProceedToCheckout}
                    disabled={selectedCount === 0 || isProcessing || !summary?.deliveryFeeCalculated || Boolean(coverageError)}
                    className="ek-pay group"
                  >
                    <span>Proceed to checkout</span>
                    <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
                  </button>


                </div>
            </div>
          </div>
        )}

        {/* 4. SAVED ITEMS VIEW */}
        {activeTab === 'saved' && (
          <div className="w-full">
            {savedItemsIsEmpty ? (
              <div className="bg-white rounded-3xl p-12 text-center shadow-xs border border-gray-100 max-w-2xl mx-auto">
                <Bookmark size={48} className="mx-auto text-gray-300 mb-4" />
                <h3 className="text-xl font-bold text-slate-800">No items saved for later</h3>
                <p className="text-gray-400 text-sm mt-1 mb-6">
                  Save active items from your cart to buy them later.
                </p>
                <button
                  onClick={() => setActiveTab('active')}
                  className="bg-gradient-to-r from-[#228b22] to-[#1c711c] text-white px-6 py-2.5 rounded-xl font-bold shadow-md hover:opacity-90 transition"
                >
                  View Active Cart
                </button>
              </div>
            ) : (
              <div className="bg-white rounded-3xl shadow-xs overflow-hidden border border-gray-100 max-w-4xl mx-auto">
                {/* Table Header */}
                <div className="hidden md:grid grid-cols-[3fr_1.5fr_1.5fr_0.5fr] items-center bg-gray-50 px-6 py-4 border-b border-gray-100 text-xs font-extrabold uppercase text-slate-500 tracking-wider">
                  <div>Product</div>
                  <div className="text-center">Price</div>
                  <div className="text-center">Action</div>
                  <div className="text-right">Remove</div>
                </div>

                {/* Items */}
                <div className="divide-y divide-gray-100">
                  <AnimatePresence initial={false}>
                    {savedItems.map((item) => {
                      const product = item.product;
                      if (!product) return null;
                      const priceVal = product.price;

                      return (
                        <motion.div
                          key={item.productId}
                          initial={{ opacity: 0, y: 15 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, x: -30 }}
                          className="grid grid-cols-1 md:grid-cols-[3fr_1.5fr_1.5fr_0.5fr] items-center p-5 md:p-6 gap-4 md:gap-0 hover:bg-slate-50/50 transition-colors"
                        >
                          {/* Product Info */}
                          <div className="flex items-center gap-4">
                            <Link href={`/products/${item.productId}`} className="relative w-16 h-16 border border-gray-100 rounded-2xl overflow-hidden bg-white p-2 hover:opacity-90 transition-opacity flex-shrink-0">
                              <Image
                                src={getProductImage(product)}
                                alt={product.name}
                                fill
                                sizes="64px"
                                className="object-contain p-1"
                              />
                            </Link>
                            <div className="min-w-0 flex-1">
                              <Link href={`/products/${item.productId}`}>
                                <h4 className="text-sm md:text-base font-bold text-slate-800 hover:text-[#228b22] cursor-pointer whitespace-normal break-words leading-tight">
                                  {product.name}
                                </h4>
                              </Link>
                              <p className="text-xs text-gray-400 mt-1 font-bold">
                                Quantity: {item.quantity}
                              </p>
                            </div>
                          </div>

                          {/* Price */}
                          <div className="flex md:block justify-between items-center text-center">
                            <span className="md:hidden text-xs font-bold text-gray-400">Price</span>
                            <span className="font-bold text-slate-700">
                              ₦{priceVal.toLocaleString()}
                            </span>
                          </div>

                          {/* Move to active */}
                          <div className="flex md:block justify-center">
                            <button
                              onClick={() => handleMoveToCart(item.productId)}
                              className="px-4 py-2 bg-purple-50 text-[#228b22] hover:bg-purple-100 border border-purple-100 font-bold rounded-xl transition text-sm flex items-center justify-center gap-2 active:scale-95"
                            >
                              <ShoppingBag size={14} />
                              Move to Cart
                            </button>
                          </div>

                          {/* Delete */}
                          <div className="flex md:block justify-end">
                            <button
                              onClick={() => handleDeleteItem(item.productId)}
                              className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition"
                              title="Delete item"
                            >
                              <Trash2 size={18} />
                            </button>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              </div>
            )}
          </div>
        )}
        </>)}
      </main>

      {/* ── 5. CONFIRMATION MODALS ── */}

      {/* Clear All Modal */}
      {showClearAllModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setShowClearAllModal(false)} />
          <div className="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl p-6 border border-red-50 animate-in zoom-in-95 duration-200 z-10">
            <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4 animate-bounce">
              <Trash2 size={22} className="text-red-600" />
            </div>
            <h3 className="text-lg font-bold text-slate-800 mb-2 text-center">Clear Entire Cart?</h3>
            <p className="text-gray-500 text-sm mb-6 text-center leading-relaxed">
              Are you sure you want to clear your cart? This will delete <span className="text-red-500 font-bold">both</span> active items and saved items.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowClearAllModal(false)}
                className="flex-1 py-2.5 border border-gray-200 text-slate-700 font-bold rounded-xl hover:bg-gray-50 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleClearAll}
                className="flex-1 py-2.5 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 transition"
              >
                Yes, Clear All
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear Selected Modal */}
      {showClearSelectedModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setShowClearSelectedModal(false)} />
          <div className="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl p-6 border border-red-50 animate-in zoom-in-95 duration-200 z-10">
            <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4 animate-bounce">
              <Trash2 size={22} className="text-red-600" />
            </div>
            <h3 className="text-lg font-bold text-slate-800 mb-2 text-center">Delete Selected Items?</h3>
            <p className="text-gray-500 text-sm mb-6 text-center leading-relaxed">
              Are you sure you want to remove the <span className="font-bold text-purple-600">{selectedCount}</span> selected items from your active cart?
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowClearSelectedModal(false)}
                className="flex-1 py-2.5 border border-gray-200 text-slate-700 font-bold rounded-xl hover:bg-gray-50 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleClearSelected}
                className="flex-1 py-2.5 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 transition"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}


    </div>
  );
}
