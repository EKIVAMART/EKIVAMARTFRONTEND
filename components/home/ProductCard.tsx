'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Heart, MapPin, Star, Store } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAppDispatch, useAppSelector, useWishlist } from '@/lib/hooks';
import { addWishlistItem, removeWishlistItem } from '@/lib/features/wishlist/wishlistSlice';
import { addItemToCartApi } from '@/lib/features/cart/cartSlice';
import './catalog-card.css';

const money = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', minimumFractionDigits: 0, maximumFractionDigits: 2 });

export interface LandingProduct {
  id: string;
  name: string;
  image: string;
  price: number;
  compareAtPrice?: number;
  discountPercent?: number;
  isInStock?: boolean;
  rating: number;
  reviewCount: number;
  location: string;
  vendor: string;
  storeName: string;
  href?: string;
}

export default function ProductCard({ product, compact = false }: { product: LandingProduct; isMobile?: boolean; compact?: boolean }) {
  const dispatch = useAppDispatch();
  const signedIn = useAppSelector(state => state.auth.isAuthenticated);
  const saved = useWishlist().includes(product.id);
  const inCart = useAppSelector(state => state.cart.activeProductIds.includes(product.id));
  const savedInCart = useAppSelector(state => state.cart.savedProductIds.includes(product.id));
  const [adding, setAdding] = useState(false);
  const href = product.href || '/products/' + product.id;
  const store = product.storeName || product.vendor;
  const rating = Number(product.rating);
  const compare = product.compareAtPrice != null && product.compareAtPrice > product.price;
  const location = typeof product.location === 'string' ? product.location.split(',').at(-1)?.trim() : '';
  function toggleSaved() {
    if (!signedIn) { toast.error('Please log in to manage your wishlist'); return; }
    if (saved) void dispatch(removeWishlistItem(product.id));
    else void dispatch(addWishlistItem(product.id));
  }
  async function addToCart() {
    if (!signedIn) { toast.error('Please log in to add items to your cart'); return; }
    if (adding || inCart || savedInCart || product.isInStock === false) return;
    setAdding(true);
    try { await dispatch(addItemToCartApi({ productId: product.id, quantity: 1 })); }
    finally { setAdding(false); }
  }
  return (
    <article className={'ek-product-card catalog-card' + (compact ? ' compact-card' : '')}>
      <div className="catalog-photo">
        <Link href={href} prefetch={false} aria-label={product.name} tabIndex={-1}>
          <Image src={product.image} alt="" fill sizes={compact ? '(max-width: 640px) 44vw, 205px' : '(max-width: 639px) 46vw, (max-width: 929px) 30vw, 300px'} />
        </Link>
        <button type="button" className="catalog-save" onClick={toggleSaved} aria-pressed={saved}
          aria-label={(saved ? 'Remove from wishlist: ' : 'Add to wishlist: ') + product.name}>
          <Heart size={18} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
      </div>
      <div className="catalog-info">
        <Link href={href} prefetch={false} className="catalog-name">{product.name}</Link>
        <div className="catalog-price"><strong>{money.format(product.price)}</strong>
          {compare && <del>{money.format(product.compareAtPrice!)}</del>}
          {compare && !!product.discountPercent && <span className="catalog-saving">−{product.discountPercent}%</span>}
        </div>
        {!compact && product.reviewCount > 0 && Number.isFinite(rating) && <span className="catalog-meta">
          <Star size={14} fill="currentColor" className="catalog-star" aria-hidden="true" />
          {rating.toFixed(1)} ({product.reviewCount})
        </span>}
        {!compact && store && <span className="catalog-meta"><Store size={14} aria-hidden="true" />{store}</span>}
        {!compact && location && <span className="catalog-meta"><MapPin size={14} aria-hidden="true" />{location}</span>}
      </div>
      <button type="button" className="catalog-add" onClick={() => void addToCart()}
        disabled={adding || inCart || savedInCart || product.isInStock === false}>
        {inCart ? 'Added to cart' : savedInCart ? 'Saved for later' : product.isInStock === false ? 'Out of stock' : adding ? 'Adding…' : 'Add to cart'}
      </button>
    </article>
  );
}
