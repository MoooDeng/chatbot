import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptyConversationState,
  normalizeConversationState,
  reduceConversationState
} from '../src/agent/conversationState.js';

test('stores exact search filters and pagination metadata', () => {
  const state = reduceConversationState(createEmptyConversationState(), {
    plan: {
      intent: 'search rings by ascending price',
      language: 'th',
      toolName: 'searchProducts',
      arguments: {
        category: 'ring',
        sortBy: 'price_asc',
        limit: 5,
        offset: 0
      }
    },
    toolResult: {
      products: [
        { code: 'TFY-RING-003' },
        { code: 'TFY-RING-005' }
      ],
      totalMatches: 7,
      returnedCount: 2,
      hasMore: true,
      offset: 0,
      nextOffset: 2
    }
  });

  assert.deepEqual(state.activeFilters, {
    category: 'ring',
    sortBy: 'price_asc',
    limit: 5,
    offset: 0
  });
  assert.deepEqual(state.lastProductCodes, [
    'TFY-RING-003',
    'TFY-RING-005'
  ]);
  assert.equal(state.lastSearch.totalMatches, 7);
  assert.equal(state.lastSearch.nextOffset, 2);
});

test('a new search replaces stale filters instead of merging them', () => {
  const previous = normalizeConversationState({
    activeFilters: {
      category: 'ring',
      maxPrice: 20000
    }
  });

  const next = reduceConversationState(previous, {
    plan: {
      intent: 'show all necklaces',
      language: 'th',
      toolName: 'searchProducts',
      arguments: {
        category: 'necklace',
        sortBy: 'price_asc',
        limit: 5
      }
    },
    toolResult: {
      products: [],
      totalMatches: 0,
      returnedCount: 0,
      hasMore: false,
      offset: 0,
      nextOffset: null
    }
  });

  assert.equal(next.activeFilters.category, 'necklace');
  assert.equal(next.activeFilters.maxPrice, undefined);
});

test('stores the selected product from authoritative tool data', () => {
  const state = reduceConversationState(createEmptyConversationState(), {
    plan: {
      intent: 'inspect selected product',
      language: 'th',
      toolName: 'getProductDetail',
      arguments: {
        productCode: 'TFY-RING-003'
      }
    },
    toolResult: {
      product: {
        code: 'TFY-RING-003'
      }
    }
  });

  assert.equal(state.selectedProductCode, 'TFY-RING-003');
  assert.deepEqual(state.lastProductCodes, ['TFY-RING-003']);
});

test('stores a server-validated order draft and confirmed order number', () => {
  const prepared = reduceConversationState(createEmptyConversationState(), {
    plan: {
      intent: 'prepare order',
      language: 'th',
      toolName: 'prepareOrder',
      arguments: {}
    },
    toolResult: {
      orderDraft: {
        draftId: 'draft-001',
        status: 'ready_for_confirmation',
        productCode: 'TFY-RING-003',
        productName: 'Tiffany Stackable Band',
        quantity: 1,
        unitPrice: 12900,
        totalPrice: 12900,
        customerName: 'Test Customer',
        customerPhone: '0812345678',
        deliveryAddress: 'Bangkok',
        paymentMethod: 'bank_transfer',
        missingFields: [],
        confirmationRequired: true,
        paymentStatus: 'pending'
      }
    }
  });

  assert.equal(prepared.orderDraft.status, 'ready_for_confirmation');
  assert.equal(prepared.orderDraft.confirmationRequired, true);
  assert.equal(prepared.orderDraft.totalPrice, 12900);

  const confirmed = reduceConversationState(prepared, {
    plan: {
      intent: 'confirm order',
      language: 'th',
      toolName: 'confirmOrder',
      arguments: {}
    },
    toolResult: {
      orderDraft: {
        ...prepared.orderDraft,
        status: 'created',
        confirmationRequired: false,
        orderNo: 'TFY2026072400001'
      }
    }
  });

  assert.equal(confirmed.orderDraft.status, 'created');
  assert.equal(confirmed.orderDraft.orderNo, 'TFY2026072400001');
});

test('clears an unsubmitted order draft after cancellation', () => {
  const state = normalizeConversationState({
    orderDraft: {
      draftId: 'draft-001',
      status: 'collecting',
      productCode: 'TFY-RING-003'
    }
  });
  const cancelled = reduceConversationState(state, {
    plan: {
      intent: 'cancel checkout',
      language: 'th',
      toolName: 'cancelOrder',
      arguments: {}
    },
    toolResult: {
      orderDraft: null
    }
  });

  assert.equal(cancelled.orderDraft, null);
});

test('show_more accumulates displayed products without losing prior references', () => {
  const previous = normalizeConversationState({
    lastProductCodes: [
      'TFY-NECK-001',
      'TFY-NECK-002'
    ],
    lastSearch: {
      filters: {
        category: 'necklace',
        limit: 2,
        offset: 0
      },
      totalMatches: 4,
      returnedCount: 2,
      displayedCount: 2,
      hasMore: true,
      offset: 0,
      nextOffset: 2,
      navigationMode: 'new_search',
      productCodes: [
        'TFY-NECK-001',
        'TFY-NECK-002'
      ],
      displayedProductCodes: [
        'TFY-NECK-001',
        'TFY-NECK-002'
      ]
    }
  });
  const next = reduceConversationState(previous, {
    plan: {
      intent: 'show remaining necklaces',
      language: 'th',
      toolName: 'searchProducts',
      arguments: {
        navigationMode: 'show_more'
      }
    },
    toolResult: {
      navigationMode: 'show_more',
      appliedFilters: {
        category: 'necklace',
        limit: 2,
        offset: 2
      },
      products: [
        { code: 'TFY-NECK-003' },
        { code: 'TFY-NECK-004' }
      ],
      totalMatches: 4,
      returnedCount: 2,
      hasMore: false,
      offset: 2,
      nextOffset: null
    }
  });

  assert.deepEqual(next.lastProductCodes, [
    'TFY-NECK-001',
    'TFY-NECK-002',
    'TFY-NECK-003',
    'TFY-NECK-004'
  ]);
  assert.equal(next.lastSearch.displayedCount, 4);
  assert.equal(next.lastNavigationMode, 'show_more');
});

test('show_all replaces a partial page with the complete returned collection', () => {
  const previous = normalizeConversationState({
    lastProductCodes: ['TFY-NECK-006', 'TFY-NECK-007']
  });
  const next = reduceConversationState(previous, {
    plan: {
      intent: 'show all necklaces',
      language: 'th',
      toolName: 'searchProducts',
      arguments: {
        navigationMode: 'show_all'
      }
    },
    toolResult: {
      navigationMode: 'show_all',
      appliedFilters: {
        category: 'necklace',
        limit: 10,
        offset: 0
      },
      products: [
        { code: 'TFY-NECK-001' },
        { code: 'TFY-NECK-002' },
        { code: 'TFY-NECK-003' }
      ],
      totalMatches: 3,
      returnedCount: 3,
      hasMore: false,
      offset: 0,
      nextOffset: null
    }
  });

  assert.deepEqual(next.lastProductCodes, [
    'TFY-NECK-001',
    'TFY-NECK-002',
    'TFY-NECK-003'
  ]);
  assert.equal(next.lastSearch.displayedCount, 3);
  assert.equal(next.lastNavigationMode, 'show_all');
});
