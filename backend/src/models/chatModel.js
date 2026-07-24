import { connectSql, sql } from '../config/db.js';
import { logInfo } from '../utils/logger.js';

export async function loadRecentChatHistory(threadId, limit = 10) {
  const startedAt = Date.now();
  const pool = await connectSql();
  const safeLimit = Math.min(Math.max(Number(limit) || 10, 2), 30);
  const result = await pool
    .request()
    .input('threadId', sql.NVarChar(100), threadId)
    .input('limit', sql.Int, safeLimit)
    .query(`
      SELECT
        FTTcdRole,
        FTTcdMessage
      FROM (
        SELECT TOP (@limit)
          FNTcdSeqNo,
          FTTcdRole,
          FTTcdMessage
        FROM dbo.TCNTTfyChatDT
        WHERE FTTchThreadID = @threadId
        ORDER BY FNTcdSeqNo DESC
      ) AS RecentMessages
      ORDER BY FNTcdSeqNo ASC;
    `);

  const history = result.recordset
    .filter((item) => ['user', 'assistant'].includes(item.FTTcdRole))
    .map((item) => ({
      role: item.FTTcdRole,
      content: item.FTTcdMessage
    }));

  logInfo('chat.model', 'recent chat history loaded from SQL Server', {
    threadId,
    count: history.length,
    durationMs: Date.now() - startedAt
  });

  return history;
}

export async function loadConversationState(threadId) {
  const startedAt = Date.now();
  const pool = await connectSql();
  const result = await pool
    .request()
    .input('threadId', sql.NVarChar(100), threadId)
    .query(`
      SELECT TOP (1)
        FTTchStateJson
      FROM dbo.TCNTTfyChatHD
      WHERE FTTchThreadID = @threadId;
    `);

  const state = parseStateJson(result.recordset[0]?.FTTchStateJson);

  logInfo('chat.model', 'conversation state loaded from SQL Server', {
    threadId,
    found: Boolean(state),
    durationMs: Date.now() - startedAt
  });

  return state;
}

export async function appendChatTurn({
  threadId,
  userMessage,
  assistantMessage,
  conversationState
}) {
  const startedAt = Date.now();
  const pool = await connectSql();
  const transaction = new sql.Transaction(pool);
  const stateJson = JSON.stringify(conversationState ?? {});

  await transaction.begin();

  try {
    await new sql.Request(transaction)
      .input('threadId', sql.NVarChar(100), threadId)
      .input('stateJson', sql.NVarChar(sql.MAX), stateJson)
      .query(`
        IF NOT EXISTS (
          SELECT 1
          FROM dbo.TCNTTfyChatHD WITH (UPDLOCK, HOLDLOCK)
          WHERE FTTchThreadID = @threadId
        )
        BEGIN
          INSERT INTO dbo.TCNTTfyChatHD (
            FTTchThreadID,
            FTTchStateJson,
            FTTchStaSession,
            FTCreateBy
          )
          VALUES (
            @threadId,
            @stateJson,
            '1',
            N'CHATBOT'
          );
        END
        ELSE
        BEGIN
          UPDATE dbo.TCNTTfyChatHD
          SET FTTchStateJson = @stateJson,
              FTLastUpdBy = N'CHATBOT',
              FDLastUpdOn = SYSUTCDATETIME()
          WHERE FTTchThreadID = @threadId;
        END
      `);

    await new sql.Request(transaction)
      .input('threadId', sql.NVarChar(100), threadId)
      .input('userMessage', sql.NVarChar(sql.MAX), userMessage)
      .input('assistantMessage', sql.NVarChar(sql.MAX), assistantMessage)
      .query(`
        DECLARE @NextSeq INT;

        SELECT @NextSeq = ISNULL(MAX(FNTcdSeqNo), 0) + 1
        FROM dbo.TCNTTfyChatDT WITH (UPDLOCK, HOLDLOCK)
        WHERE FTTchThreadID = @threadId;

        INSERT INTO dbo.TCNTTfyChatDT (
          FTTchThreadID,
          FNTcdSeqNo,
          FTTcdRole,
          FTTcdMessage
        )
        VALUES (
          @threadId,
          @NextSeq,
          N'user',
          @userMessage
        );

        INSERT INTO dbo.TCNTTfyChatDT (
          FTTchThreadID,
          FNTcdSeqNo,
          FTTcdRole,
          FTTcdMessage
        )
        VALUES (
          @threadId,
          @NextSeq + 1,
          N'assistant',
          @assistantMessage
        );
      `);

    await transaction.commit();

    logInfo('chat.model', 'chat turn persisted to SQL Server', {
      threadId,
      durationMs: Date.now() - startedAt
    });
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

function parseStateJson(value) {
  if (typeof value !== 'string' || value.trim() === '') return null;

  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed
      : null;
  } catch {
    return null;
  }
}
