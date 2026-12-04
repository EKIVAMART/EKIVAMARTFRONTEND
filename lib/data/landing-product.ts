import type { LandingProduct } from '@/components/home/ProductCard';

function amount(value: unknown) {
  if (typeof value !== 'number' && !(typeof value === 'string' && value.trim())) return undefined;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : undefined;
}

export function mapProduct(raw: any): LandingProduct {
  const images = Array.isArray(raw.images) ? raw.images : [];
  const first = images.find((image: any) => image?.isPrimary && image.url)
    ?? images.find((image: any) => typeof image === 'string' || image?.url);
  const primaryImg =
    (typeof first === 'string' ? first : first?.url) ||
    raw.preview ||
    '/images/product_cover_image.png';

  const priceVal = amount(raw.price?.amount ?? raw.price);
  const compareAt = amount(raw.compareAtPrice?.amount ?? raw.compareAtPrice ?? raw.mrp);
  const discountPct = raw.discountPercentage;

  const locObj = raw.location;
  const locationStr =
    typeof locObj === 'object' && locObj !== null
      ? [locObj.town, locObj.lga, locObj.state].filter(Boolean).join(', ') ||
        'Nigeria'
      : typeof locObj === 'string'
        ? locObj
        : 'Nigeria';

  return {
    id: String(raw.id || raw._id || ''),
    name: raw.name || 'Product',
    image: primaryImg,
    price: priceVal ?? 0,
    compareAtPrice: priceVal === undefined ? undefined : compareAt,
    discountPercent:
      typeof discountPct === 'number' && discountPct > 0
        ? discountPct
        : undefined,
    rating: Number(raw.ratingAverage ?? raw.averageRating ?? (typeof raw.rating === 'number' ? raw.rating : 0)),
    reviewCount: Number(raw.reviewCount ?? raw.ratingCount ?? (Array.isArray(raw.rating) ? raw.rating.length : 0)),
    location: locationStr,
    vendor:
      raw.storeName || raw.store?.name || raw.vendor?.name || '',
    storeName:
      raw.storeName || raw.store?.name || raw.vendor?.name || '',
    href: `/products/${raw.id || raw._id}`,
  };
}
