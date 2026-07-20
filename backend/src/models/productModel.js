import { connectSql } from '../config/db.js';
import { logInfo } from '../utils/logger.js';

export async function getActiveProducts() {
  const startedAt = Date.now();
  const pool = await connectSql();
  const result = await pool.request().query(`
    SELECT
      FTPdtCode,
      FTPdtName,
      FTPdtNameOth,
      FTPdtModel,
      FTPdtMaterial,
      FTPdtColor,
      FCPdtSalePrice
    FROM dbo.TCNMTfyPdt
    WHERE FTPdtStaActive = '1'
    ORDER BY FCPdtSalePrice ASC, FTPdtCode ASC;
  `);

  logInfo('product.model', 'active products loaded from SQL Server', {
    count: result.recordset.length,
    durationMs: Date.now() - startedAt
  });

  return result.recordset.map(mapProductRecord);
}

function mapProductRecord(record) {
  const code = record.FTPdtCode;
  const name = record.FTPdtName;
  const localName = record.FTPdtNameOth ?? '';
  const material = record.FTPdtMaterial ?? '';
  const color = record.FTPdtColor ?? '';
  const model = record.FTPdtModel ?? '';

  return {
    code,
    name,
    localName,
    model,
    material,
    color,
    price: Number(record.FCPdtSalePrice),
    type: inferType({ code, name, localName, model }),
    keywords: buildKeywords({ code, name, localName, model, material, color }),
    tags: inferTags({ code, name, localName, model, color })
  };
}

function inferType({ code, name, localName, model }) {
  const value = `${code} ${name} ${localName} ${model}`.toLowerCase();

  if (includesAny(value, ['ring', 'แหวน'])) return 'ring';
  if (includesAny(value, ['neck', 'pendant', 'สร้อย', 'หัวใจ'])) return 'necklace';
  if (includesAny(value, ['brace', 'กำไล', 'ข้อมือ'])) return 'bracelet';

  return 'jewelry';
}

function inferTags({ code, name, localName, model, color }) {
  const value = `${code} ${name} ${localName} ${model} ${color}`.toLowerCase();
  const tags = new Set(['gift']);

  if (includesAny(value, ['ring', 'แหวน'])) {
    tags.add('anniversary');
    tags.add('romantic');
    tags.add('premium');
    tags.add('daily');
  }

  if (includesAny(value, ['heart', 'หัวใจ', 'pendant', 'neck'])) {
    tags.add('romantic');
    tags.add('girlfriend');
    tags.add('accessible');
  }

  if (includesAny(value, ['bracelet', 'blue', 'กำไล', 'tiffany blue'])) {
    tags.add('signature');
    tags.add('friend');
    tags.add('graduation');
  }

  return Array.from(tags);
}

function buildKeywords({ code, name, localName, model, material, color }) {
  const words = `${code} ${name} ${localName} ${model} ${material} ${color}`
    .toLowerCase()
    .split(/[\s\-_/()]+/)
    .filter((word) => word.length >= 2);

  return Array.from(new Set(words));
}

function includesAny(value, keywords) {
  return keywords.some((keyword) => value.includes(keyword));
}
