import {
  getProductByCode,
  getProductsByCodes,
  searchProducts
} from '../models/productModel.js';

export async function runProductTool(toolName, args = {}) {
  if (toolName === 'searchProducts') {
    const filters = sanitizeProductFilters(args);
    const result = await searchProducts(filters);
    const products = result.products.map(toProductDto);

    return {
      toolName,
      navigationMode: args.navigationMode ?? 'new_search',
      appliedFilters: filters,
      products,
      totalMatches: result.totalMatches,
      returnedCount: products.length,
      hasMore: result.offset + products.length < result.totalMatches,
      offset: result.offset,
      nextOffset: result.offset + products.length < result.totalMatches
        ? result.offset + products.length
        : null
    };
  }

  if (toolName === 'getProductDetail') {
    const product = args.productCode
      ? await getProductByCode(String(args.productCode).trim().toUpperCase())
      : null;

    return {
      toolName,
      product: product ? toProductDto(product) : null
    };
  }

  if (toolName === 'compareProducts') {
    const products = await getProductsByCodes(
      (args.productCodes ?? []).map((code) => String(code).trim().toUpperCase())
    );

    return {
      toolName,
      products: products.map(toProductDto)
    };
  }

  return null;
}

function sanitizeProductFilters(args) {
  return {
    minPrice: toNumberOrNull(args.minPrice),
    maxPrice: toNumberOrNull(args.maxPrice),
    category: toShortText(args.category),
    style: toShortText(args.style),
    occasion: toShortText(args.occasion),
    recipient: toShortText(args.recipient),
    material: toShortText(args.material),
    materials: toShortTextArray(args.materials),
    color: toShortText(args.color),
    keyword: toShortText(args.keyword),
    inStockOnly: args.inStockOnly === true,
    sortBy: normalizeEnum(args.sortBy, ['price_asc', 'price_desc', 'name_asc']) ?? 'price_asc',
    limit: clampLimit(toNumberOrNull(args.limit)),
    offset: clampOffset(toNumberOrNull(args.offset))
  };
}

function toProductDto(product) {
  return {
    code: product.code,
    name: product.name,
    localName: product.localName,
    model: product.model,
    category: product.category,
    style: product.style,
    occasion: product.occasion,
    material: product.material,
    color: product.color,
    stockQty: product.stockQty,
    price: product.price,
    type: product.type
  };
}

function toNumberOrNull(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function toShortText(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed.slice(0, 80) : null;
}

function toShortTextArray(value) {
  if (!Array.isArray(value)) return [];

  return [...new Set(
    value
      .map(toShortText)
      .filter(Boolean)
  )].slice(0, 10);
}

function normalizeEnum(value, allowed) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase();
  return allowed.includes(normalized) ? normalized : null;
}

function clampLimit(value) {
  if (!Number.isFinite(value)) return 5;
  return Math.min(Math.max(Math.trunc(value), 1), 10);
}

function clampOffset(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(Math.trunc(value), 0), 1000);
}
