import type { CreateProductDto, UpdateProductDto } from './api';

interface VendorPricingInput {
  id?: string;
  compareAtPrice: number;
  discount?: number;
}

export function getVendorPricingFields({ id, compareAtPrice, discount }: VendorPricingInput) {
  if (id && compareAtPrice <= 0) return {};

  const percentage = typeof discount === 'number' && Number.isFinite(discount)
    ? Math.max(0, Math.min(99, discount))
    : 0;

  return {
    compareAtPrice,
    ...(id || percentage > 0 ? { discount: percentage } : {}),
  };
}

export function adminProductUpdate(
  payload: CreateProductDto,
  existing?: { vendorPrice?: number; compareAtPrice?: number; discount?: number } | null,
): UpdateProductDto {
  const update: UpdateProductDto = { ...payload };
  const sameBase = existing && (existing.vendorPrice ?? existing.compareAtPrice) === payload.compareAtPrice;
  if (sameBase && (existing.discount ?? 0) === (payload.discount ?? 0)) {
    delete update.compareAtPrice;
    delete update.discount;
  }
  return update;
}
