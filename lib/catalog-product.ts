import { mapProduct } from '@/lib/data/landing-product';

export type RawCatalogProduct = Parameters<typeof mapProduct>[0];

export type CatalogItem = ReturnType<typeof mapProduct> & {
  categoryKey: string;
  categoryName: string;
  isInStock: boolean;
  sold: number;
  added: number;
  featured: boolean;
  saleEnd: number;
  storeSlug?: string;
};

export function mapCatalogProduct(raw: RawCatalogProduct, categoryName = ''): CatalogItem {
  const product = mapProduct(raw);
  const compare = product.compareAtPrice;
  const discount = compare && compare > product.price
    ? Math.round((compare - product.price) * 100 / compare) : undefined;
  const inStock = raw.stock?.isInStock ?? raw.isInStock ?? raw.inStock;
  return {
    ...product,
    discountPercent: discount,
    isInStock: typeof inStock === 'boolean' ? inStock : Number(raw.stock?.quantity ?? raw.stock ?? 0) > 0,
    categoryKey: String(
      raw.categoryId ??
        raw.category?.id ??
        raw.category?.name ??
        raw.category ??
        ''
    ),
    categoryName:
      categoryName ||
      raw.category?.name ||
      raw.categoryName ||
      (typeof raw.category === 'string' ? raw.category : ''),
    sold: Number(raw.unitsSold ?? raw.salesCount ?? 0),
    added: Date.parse(raw.createdAt) || 0,
    featured: Boolean(raw.isFeatured ?? raw.featured),
    saleEnd: Date.parse(raw.saleEndsAt ?? raw.flashSaleEndsAt) || 0,
    storeSlug: raw.storeSlug ?? raw.store?.slug,
  };
}
