import crypto from 'node:crypto';
import { getProductByCode } from '../models/productModel.js';
import { createOrderFromCatalog } from '../models/orderModel.js';
import { HttpError } from '../utils/HttpError.js';

const REQUIRED_FIELDS = [
  'productCode',
  'customerName',
  'customerPhone',
  'deliveryAddress',
  'paymentMethod'
];

export async function runOrderTool(toolName, args = {}, context = {}) {
  if (toolName === 'prepareOrder') {
    return prepareOrder(args, context);
  }

  if (toolName === 'confirmOrder') {
    return confirmOrder(context);
  }

  if (toolName === 'cancelOrder') {
    const activeDraft = context.conversationState?.orderDraft;

    if (activeDraft?.status === 'created') {
      return {
        toolName,
        cancelled: false,
        transactionSucceeded: false,
        failureReason: 'The order has already been created.',
        orderDraft: activeDraft
      };
    }

    return {
      toolName,
      cancelled: Boolean(activeDraft),
      transactionSucceeded: false,
      orderDraft: null
    };
  }

  return null;
}

async function prepareOrder(args, { conversationState = {} } = {}) {
  const previousDraft = conversationState.orderDraft?.status === 'created'
    ? null
    : conversationState.orderDraft;
  const productCode = normalizeProductCode(
    args.productCode
      ?? previousDraft?.productCode
      ?? conversationState.selectedProductCode
  );
  const quantity = clampQuantity(args.quantity ?? previousDraft?.quantity ?? 1);
  const product = productCode ? await getProductByCode(productCode) : null;

  if (productCode && !product) {
    throw new HttpError(404, 'Selected product is no longer available.');
  }

  if (product && product.stockQty < quantity) {
    throw new HttpError(
      409,
      `Only ${product.stockQty} item(s) are currently available for this product.`
    );
  }

  const draft = {
    draftId: previousDraft?.draftId ?? crypto.randomUUID(),
    status: 'collecting',
    productCode: product?.code ?? null,
    productName: product?.name ?? null,
    quantity,
    unitPrice: product?.price ?? 0,
    totalPrice: product ? product.price * quantity : 0,
    customerName: cleanText(
      args.customerName ?? previousDraft?.customerName,
      150
    ),
    customerPhone: normalizePhone(
      args.customerPhone ?? previousDraft?.customerPhone
    ),
    customerEmail: normalizeEmail(
      args.customerEmail ?? previousDraft?.customerEmail
    ),
    deliveryAddress: cleanText(
      args.deliveryAddress ?? previousDraft?.deliveryAddress,
      500
    ),
    paymentMethod: normalizePaymentMethod(
      args.paymentMethod ?? previousDraft?.paymentMethod
    ),
    missingFields: [],
    confirmationRequired: false,
    orderNo: null,
    paymentStatus: 'pending',
    updatedAt: new Date().toISOString()
  };

  draft.missingFields = REQUIRED_FIELDS.filter((field) => !draft[field]);
  draft.confirmationRequired = draft.missingFields.length === 0;
  draft.status = draft.confirmationRequired
    ? 'ready_for_confirmation'
    : 'collecting';

  return {
    toolName: 'prepareOrder',
    transactionSucceeded: false,
    orderDraft: draft,
    missingFields: draft.missingFields,
    confirmationRequired: draft.confirmationRequired,
    product: product
      ? {
          code: product.code,
          name: product.name,
          stockQty: product.stockQty,
          unitPrice: product.price
        }
      : null
  };
}

async function confirmOrder({ threadId, conversationState = {} } = {}) {
  const draft = conversationState.orderDraft;

  if (!draft) {
    return confirmationFailure('No active order draft was found.', null);
  }

  if (draft.status === 'created' && draft.orderNo) {
    return {
      toolName: 'confirmOrder',
      transactionSucceeded: true,
      alreadyCreated: true,
      order: {
        orderNo: draft.orderNo,
        paymentStatus: draft.paymentStatus ?? 'pending'
      },
      orderDraft: draft
    };
  }

  const missingFields = REQUIRED_FIELDS.filter((field) => !draft[field]);
  if (missingFields.length > 0 || draft.confirmationRequired !== true) {
    return confirmationFailure(
      'The order draft is incomplete.',
      {
        ...draft,
        status: 'collecting',
        missingFields,
        confirmationRequired: false,
        updatedAt: new Date().toISOString()
      }
    );
  }

  const order = await createOrderFromCatalog({
    customerName: draft.customerName,
    customerPhone: draft.customerPhone,
    customerEmail: draft.customerEmail,
    deliveryAddress: draft.deliveryAddress,
    paymentMethod: draft.paymentMethod,
    productCode: draft.productCode,
    quantity: draft.quantity,
    threadId,
    idempotencyKey: `${threadId}:${draft.draftId}`
  });
  const createdDraft = {
    ...draft,
    status: 'created',
    productName: order.productName,
    unitPrice: order.unitPrice,
    totalPrice: order.totalPrice,
    confirmationRequired: false,
    missingFields: [],
    orderNo: order.orderNo,
    paymentStatus: order.paymentStatus,
    updatedAt: new Date().toISOString()
  };

  return {
    toolName: 'confirmOrder',
    transactionSucceeded: true,
    alreadyCreated: false,
    order,
    orderDraft: createdDraft
  };
}

function confirmationFailure(reason, orderDraft) {
  return {
    toolName: 'confirmOrder',
    transactionSucceeded: false,
    failureReason: reason,
    orderDraft
  };
}

function normalizeProductCode(value) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toUpperCase();
  return /^TFY-[A-Z]+-\d+$/.test(normalized)
    ? normalized.slice(0, 50)
    : null;
}

function clampQuantity(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 1;
  return Math.min(Math.max(Math.trunc(number), 1), 10);
}

function cleanText(value, maxLength) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().replace(/\s+/g, ' ');
  return normalized ? normalized.slice(0, maxLength) : null;
}

function normalizePhone(value) {
  const text = cleanText(value, 30);
  if (!text) return null;

  const normalized = text.replace(/[^\d+]/g, '');
  return normalized.length >= 8 ? normalized : null;
}

function normalizeEmail(value) {
  const text = cleanText(value, 150);
  if (!text) return null;

  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)
    ? text.toLowerCase()
    : null;
}

function normalizePaymentMethod(value) {
  const normalized = String(value ?? '').trim().toLowerCase();
  return ['bank_transfer', 'credit_card', 'qr_payment'].includes(normalized)
    ? normalized
    : null;
}
