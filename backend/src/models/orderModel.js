import { connectSql, sql } from '../config/db.js';
import { logInfo } from '../utils/logger.js';

export async function insertOrder({ customerName, productId, productName, totalPrice, threadId }) {
  const startedAt = Date.now();
  const pool = await connectSql();
  const result = await pool
    .request()
    .input('FTCstName', sql.NVarChar(150), customerName)
    .input('FTPdtCode', sql.NVarChar(50), productId)
    .input('FTXodPdtName', sql.NVarChar(250), productName ?? productId)
    .input('FCXohGrand', sql.Decimal(18, 2), totalPrice)
    .input('FTTchThreadID', sql.NVarChar(100), threadId ?? null)
    .query(`
      DECLARE @DocPrefix NVARCHAR(11) = CONCAT(N'TFY', CONVERT(CHAR(8), SYSUTCDATETIME(), 112));
      DECLARE @NextSeq INT;
      DECLARE @FTXohDocNo NVARCHAR(30);

      SELECT @NextSeq = COUNT(1) + 1
      FROM dbo.TCNTTfyOrdHD WITH (UPDLOCK, HOLDLOCK)
      WHERE FTXohDocNo LIKE @DocPrefix + N'%';

      SET @FTXohDocNo = CONCAT(@DocPrefix, RIGHT(CONCAT(N'00000', @NextSeq), 5));

      IF @FTTchThreadID IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM dbo.TCNTTfyChatHD WHERE FTTchThreadID = @FTTchThreadID)
      BEGIN
        INSERT INTO dbo.TCNTTfyChatHD (FTTchThreadID, FTCstName, FTCreateBy)
        VALUES (@FTTchThreadID, @FTCstName, N'CHATBOT');
      END

      IF NOT EXISTS (SELECT 1 FROM dbo.TCNMTfyPdt WHERE FTPdtCode = @FTPdtCode)
      BEGIN
        INSERT INTO dbo.TCNMTfyPdt (FTPdtCode, FTPdtName, FCPdtSalePrice, FTCreateBy)
        VALUES (@FTPdtCode, @FTXodPdtName, @FCXohGrand, N'CHATBOT');
      END

      INSERT INTO dbo.TCNTTfyOrdHD (
        FTXohDocNo,
        FTTchThreadID,
        FTCstName,
        FCXohGrand,
        FTCreateBy
      )
      VALUES (
        @FTXohDocNo,
        @FTTchThreadID,
        @FTCstName,
        @FCXohGrand,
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
        @FTXohDocNo,
        1,
        @FTPdtCode,
        @FTXodPdtName,
        1,
        @FCXohGrand,
        @FCXohGrand
      );

      SELECT
        HD.FTXohDocNo,
        HD.FDXohDocDate,
        HD.FTCstName,
        DT.FTPdtCode,
        DT.FTXodPdtName,
        HD.FCXohGrand
      FROM dbo.TCNTTfyOrdHD HD
      INNER JOIN dbo.TCNTTfyOrdDT DT ON DT.FTXohDocNo = HD.FTXohDocNo
      WHERE HD.FTXohDocNo = @FTXohDocNo;
    `);

  logInfo('order.model', 'order inserted into SQL Server', {
    docNo: result.recordset[0]?.FTXohDocNo,
    productId,
    durationMs: Date.now() - startedAt
  });

  return result.recordset[0];
}
