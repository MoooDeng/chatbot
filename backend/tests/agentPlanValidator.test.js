import test from 'node:test';
import assert from 'node:assert/strict';
import { validateAgentPlan } from '../src/agent/planValidator.js';

test('accepts a semantic product search plan', () => {
  const plan = validateAgentPlan({
    scope: 'in_scope',
    confidence: 0.94,
    intent: 'find an affordable bracelet for a partner',
    toolName: 'searchProducts',
    arguments: {
      category: 'bracelet',
      recipient: 'partner',
      maxPrice: 10000,
      inStockOnly: true,
      sortBy: 'price_asc',
      limit: 5
    },
    language: 'th'
  });

  assert.equal(plan.inScope, true);
  assert.equal(plan.toolName, 'searchProducts');
  assert.equal(plan.arguments.maxPrice, 10000);
  assert.equal(plan.arguments.navigationMode, 'new_search');
});

test('accepts multiple canonical materials for a broad family search', () => {
  const plan = validateAgentPlan({
    scope: 'in_scope',
    confidence: 0.96,
    intent: 'search gold rings',
    toolName: 'searchProducts',
    arguments: {
      category: 'ring',
      materials: [
        '18K white gold',
        '18K yellow gold',
        '18K rose gold'
      ],
      limit: 5
    },
    directAnswer: null,
    language: 'th'
  });

  assert.equal(plan.arguments.materials.length, 3);
});

test('blocks tools outside the backend allowlist', () => {
  assert.throws(
    () => validateAgentPlan({
      scope: 'in_scope',
      intent: 'unsafe action',
      toolName: 'executeSql',
      arguments: { sql: 'SELECT * FROM users' },
      language: 'th'
    }),
    { statusCode: 502 }
  );
});

test('does not allow out-of-scope plans to execute a tool', () => {
  assert.throws(
    () => validateAgentPlan({
      scope: 'out_of_scope',
      intent: 'general knowledge',
      toolName: 'searchProducts',
      arguments: {},
      language: 'th'
    }),
    { statusCode: 502 }
  );
});

test('accepts a contextual out-of-scope refusal without a tool', () => {
  const plan = validateAgentPlan({
    scope: 'out_of_scope',
    confidence: 0.98,
    intent: 'unrelated cooking request',
    toolName: 'none',
    arguments: {},
    directAnswer: 'ขออภัยค่ะ ฉันไม่สามารถแนะนำสูตรอาหารได้ แต่ช่วยแนะนำสินค้าและบริการของ Tiffany ให้ได้นะคะ',
    language: 'th'
  });

  assert.equal(plan.inScope, false);
  assert.equal(plan.toolName, 'none');
  assert.match(plan.directAnswer, /Tiffany/);
});

test('allows a clarification plan without database access', () => {
  const plan = validateAgentPlan({
    scope: 'needs_clarification',
    confidence: 0.7,
    intent: 'clarify product preference',
    toolName: 'none',
    arguments: {},
    directAnswer: 'ต้องการสินค้าประเภทไหน และมีงบประมาณเท่าไรคะ',
    language: 'th'
  });

  assert.equal(plan.needsClarification, true);
  assert.equal(plan.toolName, 'none');
  assert.match(plan.directAnswer, /งบประมาณ/);
});

test('rejects comparison plans with duplicate product references', () => {
  assert.throws(
    () => validateAgentPlan({
      scope: 'in_scope',
      intent: 'compare products',
      toolName: 'compareProducts',
      arguments: {
        productCodes: ['TFY-RING-001', 'TFY-RING-001']
      },
      language: 'th'
    }),
    { statusCode: 502 }
  );
});

test('accepts a server-controlled order draft update', () => {
  const plan = validateAgentPlan({
    scope: 'in_scope',
    confidence: 0.98,
    intent: 'add delivery details to checkout',
    toolName: 'prepareOrder',
    arguments: {
      customerName: 'Test Customer',
      customerPhone: '0812345678',
      deliveryAddress: 'Bangkok',
      paymentMethod: 'bank_transfer'
    },
    directAnswer: null,
    language: 'th'
  });

  assert.equal(plan.toolName, 'prepareOrder');
  assert.equal(plan.arguments.paymentMethod, 'bank_transfer');
  assert.equal(plan.arguments.customerPhone, '0812345678');
});

test('confirmOrder cannot receive price or product arguments', () => {
  const plan = validateAgentPlan({
    scope: 'in_scope',
    confidence: 0.99,
    intent: 'confirm complete order draft',
    toolName: 'confirmOrder',
    arguments: {
      productCode: 'TFY-RING-001',
      totalPrice: 1
    },
    directAnswer: null,
    language: 'th'
  });

  assert.equal(plan.toolName, 'confirmOrder');
  assert.deepEqual(plan.arguments, {});
});

test('accepts an explicit show-all navigation plan', () => {
  const plan = validateAgentPlan({
    scope: 'in_scope',
    confidence: 0.99,
    intent: 'show the complete current necklace list',
    toolName: 'searchProducts',
    arguments: {
      category: 'necklace',
      navigationMode: 'show_all',
      limit: 10,
      offset: 0
    },
    directAnswer: null,
    language: 'th'
  });

  assert.equal(plan.arguments.navigationMode, 'show_all');
  assert.equal(plan.arguments.offset, 0);
});
