import Image from 'next/image';
import { festiveSeason } from '@/lib/seasonal-theme';

export function GreetingStrip() {
  if (!festiveSeason) return null;
  return <div className="season-strip">
    <span>Compliments of the Season</span>
  </div>;
}

export function OffersLabel() {
  return festiveSeason
    ? <><Image className="season-offers-gift" src="/seasonal/offers-gift.png" width={24} height={25} alt="" /><span>Offers</span></>
    : <span className="sr-only">Offers</span>;
}

export function SeasonCartArt() {
  return <img className="season-cart-art" src="/seasonal/cart.svg" width="160" height="108" alt="" />;
}
