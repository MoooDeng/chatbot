import { insertOrder } from '../models/orderModel.js';
import { assertNonEmptyString, assertPositiveNumber } from '../utils/validators.js';
import { logError, logInfo } from '../utils/logger.js';

export async function createOrder(req, res, next) {
  try {
    const { CustomerName, ProductID, ProductName, TotalPrice, ThreadID } = req.body;
    logInfo('order.controller', 'incoming order request', {
      productId: ProductID,
      totalPrice: TotalPrice,
      threadId: ThreadID ?? null
    });

    assertNonEmptyString(CustomerName, 'CustomerName');
    assertNonEmptyString(ProductID, 'ProductID');
    assertPositiveNumber(TotalPrice, 'TotalPrice');

    const order = await insertOrder({
      customerName: CustomerName,
      productId: ProductID,
      productName: ProductName,
      totalPrice: TotalPrice,
      threadId: ThreadID
    });

    res.status(201).json({
      message: 'Order created successfully',
      order
    });
    logInfo('order.controller', 'order created', {
      docNo: order?.FTXohDocNo,
      productId: order?.FTPdtCode,
      totalPrice: order?.FCXohGrand
    });
  } catch (error) {
    logError('order.controller', 'order request failed', {
      statusCode: error.statusCode ?? 500,
      message: error.message
    });
    next(error);
  }
}
