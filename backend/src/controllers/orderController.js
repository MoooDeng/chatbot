import { createOrderFromCatalog } from '../models/orderModel.js';
import {
  assertIntegerInRange,
  assertNonEmptyString
} from '../utils/validators.js';
import { logError, logInfo } from '../utils/logger.js';

export async function createOrder(req, res, next) {
  try {
    const {
      CustomerName,
      CustomerPhone,
      CustomerEmail,
      DeliveryAddress,
      PaymentMethod,
      ProductID,
      Quantity = 1,
      ThreadID,
      IdempotencyKey
    } = req.body;
    const requestIdempotencyKey = req.get('Idempotency-Key') ?? IdempotencyKey;

    logInfo('order.controller', 'incoming order request', {
      productId: ProductID,
      quantity: Quantity,
      threadId: ThreadID ?? null
    });

    assertNonEmptyString(CustomerName, 'CustomerName');
    assertNonEmptyString(CustomerPhone, 'CustomerPhone');
    assertNonEmptyString(DeliveryAddress, 'DeliveryAddress');
    assertNonEmptyString(PaymentMethod, 'PaymentMethod');
    assertNonEmptyString(ProductID, 'ProductID');
    assertNonEmptyString(requestIdempotencyKey, 'Idempotency-Key');
    assertIntegerInRange(Number(Quantity), 'Quantity', 1, 10);

    const order = await createOrderFromCatalog({
      customerName: CustomerName,
      customerPhone: CustomerPhone,
      customerEmail: CustomerEmail,
      deliveryAddress: DeliveryAddress,
      paymentMethod: PaymentMethod,
      productCode: ProductID,
      quantity: Number(Quantity),
      threadId: ThreadID,
      idempotencyKey: requestIdempotencyKey
    });

    res.status(201).json({
      message: 'Order created successfully',
      order
    });
    logInfo('order.controller', 'order created', {
      orderNo: order?.orderNo,
      productId: order?.productCode,
      totalPrice: order?.totalPrice
    });
  } catch (error) {
    logError('order.controller', 'order request failed', {
      statusCode: error.statusCode ?? 500,
      message: error.message
    });
    next(error);
  }
}
