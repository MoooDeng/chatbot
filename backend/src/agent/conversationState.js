const states = new Map();
const STATE_VERSION = 2;

export function createEmptyConversationState() {
  return {
    version: STATE_VERSION,
    activeFilters: {},
    lastSearch: null,
    lastProductCodes: [],
    selectedProductCode: null,
    lastPolicyTopic: null,
    lastNavigationMode: null,
    orderDraft: null,
    lastIntent: null,
    language: 'th',
    updatedAt: null
  };
}

export function getConversationState(threadId) {
  return states.get(threadId) ?? createEmptyConversationState();
}

export function hasConversationState(threadId) {
  return states.has(threadId);
}

export function setConversationState(threadId, state) {
  const normalized = normalizeConversationState(state);
  states.set(threadId, normalized);
  return normalized;
}

export function clearConversationState(threadId) {
  states.delete(threadId);
}

export function reduceConversationState(currentState, { plan, toolResult }) {
  const next = {
    ...normalizeConversationState(currentState),
    lastIntent: plan.intent ?? null,
    language: plan.language ?? currentState?.language ?? 'th',
    updatedAt: new Date().toISOString()
  };

  if (plan.toolName === 'searchProducts' && toolResult) {
    const activeFilters = sanitizeSearchState(
      toolResult.appliedFilters ?? plan.arguments
    );
    const currentProductCodes = sanitizeProductCodes(
      toolResult.products?.map((product) => product.code)
    );
    const navigationMode = normalizeEnum(
      toolResult.navigationMode ?? plan.arguments?.navigationMode,
      ['new_search', 'show_more', 'show_all', 'broaden_search']
    ) ?? 'new_search';
    const previousCodes = navigationMode === 'show_more'
      ? next.lastSearch?.displayedProductCodes ?? next.lastProductCodes
      : [];
    const displayedProductCodes = sanitizeProductCodes([
      ...previousCodes,
      ...currentProductCodes
    ]);

    next.activeFilters = activeFilters;
    next.lastProductCodes = displayedProductCodes;
    next.selectedProductCode = null;
    next.lastNavigationMode = navigationMode;
    next.lastSearch = {
      filters: activeFilters,
      totalMatches: toNonNegativeInteger(toolResult.totalMatches),
      returnedCount: toNonNegativeInteger(toolResult.returnedCount),
      displayedCount: displayedProductCodes.length,
      hasMore: toolResult.hasMore === true,
      offset: toNonNegativeInteger(toolResult.offset),
      nextOffset: toolResult.nextOffset === null
        ? null
        : toNonNegativeInteger(toolResult.nextOffset),
      navigationMode,
      productCodes: currentProductCodes,
      displayedProductCodes
    };
  }

  if (plan.toolName === 'getProductDetail' && toolResult?.product?.code) {
    next.selectedProductCode = normalizeProductCode(toolResult.product.code);
    next.lastProductCodes = sanitizeProductCodes([
      toolResult.product.code,
      ...next.lastProductCodes
    ]);
  }

  if (plan.toolName === 'compareProducts' && Array.isArray(toolResult?.products)) {
    next.lastProductCodes = sanitizeProductCodes(
      toolResult.products.map((product) => product.code)
    );
  }

  if (plan.toolName === 'getPolicy' && toolResult?.policy?.topic) {
    next.lastPolicyTopic = String(toolResult.policy.topic).slice(0, 50);
  }

  if (
    ['prepareOrder', 'confirmOrder', 'cancelOrder'].includes(plan.toolName)
    && Object.hasOwn(toolResult ?? {}, 'orderDraft')
  ) {
    next.orderDraft = normalizeOrderDraft(toolResult.orderDraft);
  }

  return normalizeConversationState(next);
}

export function normalizeConversationState(value) {
  const source = value && typeof value === 'object' && !Array.isArray(value)
    ? value
    : {};
  const lastSearch = normalizeLastSearch(source.lastSearch);

  return {
    version: STATE_VERSION,
    activeFilters: sanitizeSearchState(source.activeFilters),
    lastSearch,
    lastProductCodes: sanitizeProductCodes(source.lastProductCodes),
    selectedProductCode: normalizeProductCode(source.selectedProductCode),
    lastPolicyTopic: normalizeShortText(source.lastPolicyTopic, 50),
    lastNavigationMode: normalizeEnum(
      source.lastNavigationMode,
      ['new_search', 'show_more', 'show_all', 'broaden_search']
    ),
    orderDraft: normalizeOrderDraft(source.orderDraft),
    lastIntent: normalizeShortText(source.lastIntent, 80),
    language: source.language === 'en' ? 'en' : 'th',
    updatedAt: normalizeShortText(source.updatedAt, 40)
  };
}

function normalizeOrderDraft(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;

  const status = ['collecting', 'ready_for_confirmation', 'created']
    .includes(value.status)
    ? value.status
    : 'collecting';
  const quantity = Math.min(Math.max(toNonNegativeInteger(value.quantity) || 1, 1), 10);
  const unitPrice = toNonNegativeNumber(value.unitPrice);
  const totalPrice = toNonNegativeNumber(value.totalPrice);
  const missingFields = Array.isArray(value.missingFields)
    ? [...new Set(
        value.missingFields
          .map((item) => normalizeShortText(item, 40))
          .filter(Boolean)
      )].slice(0, 10)
    : [];

  return {
    draftId: normalizeShortText(value.draftId, 80),
    status,
    productCode: normalizeProductCode(value.productCode),
    productName: normalizeShortText(value.productName, 250),
    quantity,
    unitPrice,
    totalPrice,
    customerName: normalizeShortText(value.customerName, 150),
    customerPhone: normalizeShortText(value.customerPhone, 30),
    customerEmail: normalizeShortText(value.customerEmail, 150),
    deliveryAddress: normalizeShortText(value.deliveryAddress, 500),
    paymentMethod: normalizeEnum(
      value.paymentMethod,
      ['bank_transfer', 'credit_card', 'qr_payment']
    ),
    missingFields,
    confirmationRequired: value.confirmationRequired === true,
    orderNo: normalizeShortText(value.orderNo, 30),
    paymentStatus: normalizeEnum(value.paymentStatus, ['pending', 'paid', 'failed']),
    updatedAt: normalizeShortText(value.updatedAt, 40)
  };
}

function normalizeLastSearch(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;

  return {
    filters: sanitizeSearchState(value.filters),
    totalMatches: toNonNegativeInteger(value.totalMatches),
    returnedCount: toNonNegativeInteger(value.returnedCount),
    displayedCount: toNonNegativeInteger(value.displayedCount),
    hasMore: value.hasMore === true,
    offset: toNonNegativeInteger(value.offset),
    nextOffset: value.nextOffset === null
      ? null
      : toNonNegativeInteger(value.nextOffset),
    navigationMode: normalizeEnum(
      value.navigationMode,
      ['new_search', 'show_more', 'show_all', 'broaden_search']
    ),
    productCodes: sanitizeProductCodes(value.productCodes),
    displayedProductCodes: sanitizeProductCodes(
      value.displayedProductCodes ?? value.productCodes
    )
  };
}

function sanitizeSearchState(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};

  const result = {};
  const textFields = [
    'category',
    'style',
    'occasion',
    'recipient',
    'material',
    'color',
    'keyword',
    'sortBy'
  ];
  const textArrayFields = ['materials'];
  const numberFields = ['minPrice', 'maxPrice', 'limit', 'offset'];

  for (const field of textFields) {
    const text = normalizeShortText(value[field], 80);
    if (text) result[field] = text;
  }

  for (const field of numberFields) {
    const number = Number(value[field]);
    if (Number.isFinite(number) && number >= 0) result[field] = number;
  }

  for (const field of textArrayFields) {
    if (!Array.isArray(value[field])) continue;

    const values = [...new Set(
      value[field]
        .map((item) => normalizeShortText(item, 80))
        .filter(Boolean)
    )].slice(0, 10);

    if (values.length > 0) result[field] = values;
  }

  if (typeof value.inStockOnly === 'boolean') {
    result.inStockOnly = value.inStockOnly;
  }

  return result;
}

function sanitizeProductCodes(values) {
  if (!Array.isArray(values)) return [];

  return [...new Set(
    values
      .map(normalizeProductCode)
      .filter(Boolean)
  )].slice(0, 10);
}

function normalizeProductCode(value) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toUpperCase();
  return /^TFY-[A-Z]+-\d+$/.test(normalized) ? normalized.slice(0, 50) : null;
}

function normalizeShortText(value, maxLength) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim();
  return normalized ? normalized.slice(0, maxLength) : null;
}

function toNonNegativeInteger(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.trunc(number));
}

function toNonNegativeNumber(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, number);
}

function normalizeEnum(value, allowed) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase();
  return allowed.includes(normalized) ? normalized : null;
}
