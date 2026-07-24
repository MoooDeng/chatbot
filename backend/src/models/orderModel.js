import { connectSql, sql } from '../config/db.js';
import { HttpError } from '../utils/HttpError.js';
import { logInfo } from '../utils/logger.js';

const PAYMENT_METHODS = new Set([
  'bank_transfer',
  'credit_card',
  'qr_payment'
]);

export async function createOrderFromCatalog({
  customerName,
  customerPhone,
  customerEmail,
  deliveryAddress,
  paymentMethod,
  productCode,
  quantity,
  threadId,
  idempotencyKey
}) {
  const startedAt = Date.now();
  const normalizedQuantity = Math.min(Math.max(Math.trunc(Number(quantity) || 1), 1), 10);
  const normalizedPaymentMethod = normalizePaymentMethod(paymentMethod);
  const pool = await connectSql();
  const transaction = new sql.Transaction(pool);

  await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);

  try {
    const existingOrder = idempotencyKey
      ? await findOrderByReference(transaction, idempotencyKey)
      : null;

    if (existingOrder) {
      await transaction.commit();
      return mapOrderRecord(existingOrder);
    }

    const productResult = await new sql.Request(transaction)
      .input('productCode', sql.NVarChar(50), productCode)
      .query(`
        SELECT TOP (1)
          FTPdtCode,
          FTPdtName,
          FNPdtStkQty,
          FCPdtSalePrice
        FROM dbo.TCNMTfyPdt WITH (UPDLOCK, HOLDLOCK)
        WHERE FTPdtCode = @productCode
          AND FTPdtStaActive = '1';
      `);
    const product = productResult.recordset[0];

    if (!product) {
      throw new HttpError(404, 'Selected product is not available.');
    }

    if (Number(product.FNPdtStkQty) < normalizedQuantity) {
      throw new HttpError(409, 'Selected product does not have enough stock.');
    }

    const unitPrice = Number(product.FCPdtSalePrice);
    const totalPrice = unitPrice * normalizedQuantity;
    const orderResult = await new sql.Request(transaction)
      .input('threadId', sql.NVarChar(100), threadId ?? null)
      .input('referenceKey', sql.NVarChar(180), idempotencyKey ?? null)
      .input('customerName', sql.NVarChar(150), customerName)
      .input('customerPhone', sql.NVarChar(30), customerPhone)
      .input('customerEmail', sql.NVarChar(150), customerEmail ?? null)
      .input('deliveryAddress', sql.NVarChar(500), deliveryAddress)
      .input('paymentMethod', sql.NVarChar(20), normalizedPaymentMethod)
      .input('productCode', sql.NVarChar(50), product.FTPdtCode)
      .input('productName', sql.NVarChar(250), product.FTPdtName)
      .input('quantity', sql.Int, normalizedQuantity)
      .input('unitPrice', sql.Decimal(18, 2), unitPrice)
      .input('totalPrice', sql.Decimal(18, 2), totalPrice)
      .query(`
        DECLARE @DocPrefix NVARCHAR(11) =
          CONCAT(N'TFY', CONVERT(CHAR(8), SYSUTCDATETIME(), 112));
        DECLARE @NextSeq INT;
        DECLARE @OrderNo NVARCHAR(30);

        SELECT @NextSeq =
          ISNULL(MAX(TRY_CONVERT(INT, RIGHT(FTXohDocNo, 5))), 0) + 1
        FROM dbo.TCNTTfyOrdHD WITH (UPDLOCK, HOLDLOCK)
        WHERE FTXohDocNo LIKE @DocPrefix + N'%';

        SET @OrderNo =
          CONCAT(@DocPrefix, RIGHT(CONCAT(N'00000', @NextSeq), 5));

        IF @threadId IS NOT NULL
          AND NOT EXISTS (
            SELECT 1
            FROM dbo.TCNTTfyChatHD WITH (UPDLOCK, HOLDLOCK)
            WHERE FTTchThreadID = @threadId
          )
        BEGIN
          INSERT INTO dbo.TCNTTfyChatHD (
            FTTchThreadID,
            FTCstName,
            FTCstTel,
            FTCstEmail,
            FTCreateBy
          )
          VALUES (
            @threadId,
            @customerName,
            @customerPhone,
            @customerEmail,
            N'CHATBOT'
          );
        END
        ELSE IF @threadId IS NOT NULL
        BEGIN
          UPDATE dbo.TCNTTfyChatHD
          SET FTCstName = @customerName,
              FTCstTel = @customerPhone,
              FTCstEmail = @customerEmail,
              FTLastUpdBy = N'CHATBOT',
              FDLastUpdOn = SYSUTCDATETIME()
          WHERE FTTchThreadID = @threadId;
        END

        UPDATE dbo.TCNMTfyPdt
        SET FNPdtStkQty = FNPdtStkQty - @quantity,
            FTLastUpdBy = N'CHATBOT',
            FDLastUpdOn = SYSUTCDATETIME()
        WHERE FTPdtCode = @productCode
          AND FTPdtStaActive = '1'
          AND FNPdtStkQty >= @quantity;

        IF @@ROWCOUNT <> 1
          THROW 51001, 'Insufficient product stock.', 1;

        INSERT INTO dbo.TCNTTfyOrdHD (
          FTXohDocNo,
          FTTchThreadID,
          FTXohRefKey,
          FTCstName,
          FTCstTel,
          FTCstEmail,
          FTCstAddr,
          FTXohPayType,
          FTXohStaPay,
          FCXohGrand,
          FTXohStaDoc,
          FTCreateBy
        )
        VALUES (
          @OrderNo,
          @threadId,
          @referenceKey,
          @customerName,
          @customerPhone,
          @customerEmail,
          @deliveryAddress,
          @paymentMethod,
          '0',
          @totalPrice,
          '1',
          N'CHATBOT'
        );

        INSERT INTO dbo.TCNTTfyOrdDT (
          FTXohDocNo,
          FNXodSeqNo,
          FTPdtCode,
          FTXodPdtName,
          FCXodQty,
          FCXodSetPrice,
          FCXodNet
        )
        VALUES (
          @OrderNo,
          1,
          @productCode,
          @productName,
          @quantity,
          @unitPrice,
          @totalPrice
        );

        SELECT
          HD.FTXohDocNo,
          HD.FDXohDocDate,
          HD.FTCstName,
          HD.FTCstTel,
          HD.FTCstEmail,
          HD.FTCstAddr,
          HD.FTXohPayType,
          HD.FTXohStaPay,
          HD.FCXohGrand,
          DT.FTPdtCode,
          DT.FTXodPdtName,
          DT.FCXodQty,
          DT.FCXodSetPrice
        FROM dbo.TCNTTfyOrdHD HD
        INNER JOIN dbo.TCNTTfyOrdDT DT
          ON DT.FTXohDocNo = HD.FTXohDocNo
        WHERE HD.FTXohDocNo = @OrderNo;
      `);

    await transaction.commit();

    const order = mapOrderRecord(orderResult.recordset[0]);
    logInfo('order.model', 'order created from authoritative catalog data', {
      orderNo: order.orderNo,
      productCode: order.productCode,
      quantity: order.quantity,
      totalPrice: order.totalPrice,
      durationMs: Date.now() - startedAt
    });

    return order;
  } catch (error) {
    await rollbackSafely(transaction);

    if (error?.number === 51001) {
      throw new HttpError(409, 'Selected product does not have enough stock.');
    }

    throw error;
  }
}

async function findOrderByReference(transaction, referenceKey) {
  const result = await new sql.Request(transaction)
    .input('referenceKey', sql.NVarChar(180), referenceKey)
    .query(`
      SELECT TOP (1)
        HD.FTXohDocNo,
        HD.FDXohDocDate,
        HD.FTCstName,
        HD.FTCstTel,
        HD.FTCstEmail,
        HD.FTCstAddr,
        HD.FTXohPayType,
        HD.FTXohStaPay,
        HD.FCXohGrand,
        DT.FTPdtCode,
        DT.FTXodPdtName,
        DT.FCXodQty,
        DT.FCXodSetPrice
      FROM dbo.TCNTTfyOrdHD HD WITH (UPDLOCK, HOLDLOCK)
      INNER JOIN dbo.TCNTTfyOrdDT DT
        ON DT.FTXohDocNo = HD.FTXohDocNo
      WHERE HD.FTXohRefKey = @referenceKey
      ORDER BY DT.FNXodSeqNo;
    `);

  return result.recordset[0] ?? null;
}

function mapOrderRecord(record) {
  return {
    orderNo: record.FTXohDocNo,
    documentDate: record.FDXohDocDate,
    customerName: record.FTCstName,
    customerPhone: record.FTCstTel,
    customerEmail: record.FTCstEmail ?? null,
    deliveryAddress: record.FTCstAddr,
    paymentMethod: record.FTXohPayType,
    paymentStatus: record.FTXohStaPay === '1' ? 'paid' : 'pending',
    productCode: record.FTPdtCode,
    productName: record.FTXodPdtName,
    quantity: Number(record.FCXodQty),
    unitPrice: Number(record.FCXodSetPrice),
    totalPrice: Number(record.FCXohGrand)
  };
}

function normalizePaymentMethod(value) {
  const normalized = String(value ?? '').trim().toLowerCase();

  if (!PAYMENT_METHODS.has(normalized)) {
    throw new HttpError(400, 'Unsupported payment method.');
  }

  return normalized;
}

async function rollbackSafely(transaction) {
  try {
    if (!transaction._aborted) {
      await transaction.rollback();
    }
  } catch {
    // Preserve the original transaction error.
  }
}
