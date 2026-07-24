import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { connectSql, sql } from '../src/config/db.js';
import { createOrderFromCatalog } from '../src/models/orderModel.js';
import { runOrderTool } from '../src/tools/orderTools.js';

const pool = await connectSql();
const productResult = await pool.request().query(`
  SELECT TOP (1)
    FTPdtCode,
    FCPdtSalePrice
  FROM dbo.TCNMTfyPdt
  WHERE FTPdtStaActive = '1'
    AND FNPdtStkQty > 0
  ORDER BY FTPdtCode;
`);
const product = productResult.recordset[0];

assert.ok(product, 'An active in-stock product is required.');

const threadId = `verify_${crypto.randomUUID()}`;
let order = null;
let referenceKey = null;

try {
  const prepared = await runOrderTool('prepareOrder', {
    productCode: product.FTPdtCode,
    quantity: 1,
    customerName: 'Integration Test',
    customerPhone: '0800000000',
    customerEmail: 'integration@example.com',
    deliveryAddress: 'Bangkok test address',
    paymentMethod: 'bank_transfer'
  }, {
    threadId,
    conversationState: {}
  });

  assert.equal(prepared.confirmationRequired, true);
  assert.deepEqual(prepared.missingFields, []);
  assert.equal(prepared.orderDraft.totalPrice, Number(product.FCPdtSalePrice));

  referenceKey = `${threadId}:${prepared.orderDraft.draftId}`;
  const confirmed = await runOrderTool('confirmOrder', {}, {
    threadId,
    conversationState: {
      orderDraft: prepared.orderDraft
    }
  });

  assert.equal(confirmed.transactionSucceeded, true);
  order = confirmed.order;
  assert.ok(order.orderNo, 'The order must have an order number.');
  assert.equal(order.productCode, product.FTPdtCode);
  assert.equal(order.unitPrice, Number(product.FCPdtSalePrice));
  assert.equal(order.totalPrice, Number(product.FCPdtSalePrice));
  assert.equal(order.paymentStatus, 'pending');

  const repeated = await createOrderFromCatalog({
    customerName: 'Integration Test',
    customerPhone: '0800000000',
    customerEmail: 'integration@example.com',
    deliveryAddress: 'Bangkok test address',
    paymentMethod: 'bank_transfer',
    productCode: product.FTPdtCode,
    quantity: 1,
    threadId,
    idempotencyKey: referenceKey
  });

  assert.equal(repeated.orderNo, order.orderNo, 'A retry must not create a second order.');
  console.log(`Verified order flow and idempotency with ${order.orderNo}`);
} finally {
  const transaction = new sql.Transaction(pool);
  await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);

  try {
    const cleanupResult = await new sql.Request(transaction)
      .input('referenceKey', sql.NVarChar(180), referenceKey)
      .input('threadId', sql.NVarChar(100), threadId)
      .query(`
        SELECT
          DT.FTPdtCode,
          DT.FCXodQty
        INTO #CleanupItems
        FROM dbo.TCNTTfyOrdHD HD WITH (UPDLOCK, HOLDLOCK)
        INNER JOIN dbo.TCNTTfyOrdDT DT
          ON DT.FTXohDocNo = HD.FTXohDocNo
        WHERE HD.FTXohRefKey = @referenceKey;

        UPDATE P
        SET P.FNPdtStkQty = P.FNPdtStkQty + CONVERT(INT, C.FCXodQty),
            P.FTLastUpdBy = N'VERIFY',
            P.FDLastUpdOn = SYSUTCDATETIME()
        FROM dbo.TCNMTfyPdt P
        INNER JOIN #CleanupItems C
          ON C.FTPdtCode = P.FTPdtCode;

        DELETE DT
        FROM dbo.TCNTTfyOrdDT DT
        INNER JOIN dbo.TCNTTfyOrdHD HD
          ON HD.FTXohDocNo = DT.FTXohDocNo
        WHERE HD.FTXohRefKey = @referenceKey;

        DELETE FROM dbo.TCNTTfyOrdHD
        WHERE FTXohRefKey = @referenceKey;

        DELETE FROM dbo.TCNTTfyChatHD
        WHERE FTTchThreadID = @threadId
          AND NOT EXISTS (
            SELECT 1
            FROM dbo.TCNTTfyChatDT
            WHERE FTTchThreadID = @threadId
          );

        SELECT COUNT(1) AS cleanedCount
        FROM #CleanupItems;
      `);

    await transaction.commit();
    console.log(`Cleaned ${cleanupResult.recordset[0]?.cleanedCount ?? 0} verification item(s)`);

    const remaining = await pool.request()
      .input('referenceKey', sql.NVarChar(180), referenceKey)
      .input('threadId', sql.NVarChar(100), threadId)
      .query(`
        SELECT
          (SELECT COUNT(1)
           FROM dbo.TCNTTfyOrdHD
           WHERE FTXohRefKey = @referenceKey) AS orderCount,
          (SELECT COUNT(1)
           FROM dbo.TCNTTfyChatHD
           WHERE FTTchThreadID = @threadId) AS chatCount;
      `);

    assert.equal(remaining.recordset[0].orderCount, 0);
    assert.equal(remaining.recordset[0].chatCount, 0);
  } catch (error) {
    await transaction.rollback();
    throw error;
  }

  await pool.close();
}
