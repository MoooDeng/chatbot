import { connectSql, sql } from '../config/db.js';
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
      FTPdtCate,
      FTPdtStyle,
      FTPdtOccasion,
      FTPdtMaterial,
      FTPdtColor,
      FNPdtStkQty,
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

export async function searchProducts(filters = {}) {
  const startedAt = Date.now();
  const pool = await connectSql();
  const request = pool.request();
  const limit = clampLimit(filters.limit);
  const offset = clampOffset(filters.offset);
  const where = [`FTPdtStaActive = '1'`];

  request.input('limit', sql.Int, limit);
  request.input('offset', sql.Int, offset);

  if (Number.isFinite(filters.minPrice)) {
    request.input('minPrice', sql.Decimal(18, 2), filters.minPrice);
    where.push('FCPdtSalePrice >= @minPrice');
  }

  if (Number.isFinite(filters.maxPrice)) {
    request.input('maxPrice', sql.Decimal(18, 2), filters.maxPrice);
    where.push('FCPdtSalePrice <= @maxPrice');
  }

  if (Array.isArray(filters.materials) && filters.materials.length > 0) {
    addAnyLikeFilter({
      request,
      where,
      field: 'FTPdtMaterial',
      name: 'materialAny',
      values: filters.materials
    });
  } else {
    addLikeFilter({ request, where, field: 'FTPdtMaterial', name: 'material', value: filters.material });
  }
  addLikeFilter({ request, where, field: 'FTPdtColor', name: 'color', value: filters.color });
  addLikeFilter({ request, where, field: 'FTPdtStyle', name: 'style', value: filters.style });
  addOccasionRecipientFilter({ request, where, occasion: filters.occasion, recipient: filters.recipient });

  if (filters.inStockOnly === true) {
    where.push('FNPdtStkQty > 0');
  }

  if (filters.category) {
    request.input('category', sql.NVarChar(80), filters.category.trim());
    where.push('FTPdtCate = @category');
  }

  if (filters.keyword) {
    request.input('keyword', sql.NVarChar(120), `%${filters.keyword}%`);
    where.push(`(
      FTPdtCode LIKE @keyword OR
      FTPdtName LIKE @keyword OR
      FTPdtNameOth LIKE @keyword OR
      FTPdtModel LIKE @keyword OR
      FTPdtCate LIKE @keyword OR
      FTPdtStyle LIKE @keyword OR
      FTPdtOccasion LIKE @keyword OR
      FTPdtMaterial LIKE @keyword OR
      FTPdtColor LIKE @keyword
    )`);
  }

  const result = await request.query(`
    SELECT
      COUNT_BIG(*) OVER() AS FNTotalMatches,
      FTPdtCode,
      FTPdtName,
      FTPdtNameOth,
      FTPdtModel,
      FTPdtCate,
      FTPdtStyle,
      FTPdtOccasion,
      FTPdtMaterial,
      FTPdtColor,
      FNPdtStkQty,
      FCPdtSalePrice
    FROM dbo.TCNMTfyPdt
    WHERE ${where.join('\n      AND ')}
    ORDER BY ${getOrderBy(filters.sortBy)}
    OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY;
  `);

  logInfo('product.model', 'searched products from SQL Server', {
    count: result.recordset.length,
    filters: summarizeFilters(filters),
    durationMs: Date.now() - startedAt
  });

  return {
    products: result.recordset.map(mapProductRecord),
    totalMatches: Number(result.recordset[0]?.FNTotalMatches ?? 0),
    offset
  };
}

export async function getProductByCode(productCode) {
  const startedAt = Date.now();
  const pool = await connectSql();
  const result = await pool
    .request()
    .input('productCode', sql.NVarChar(50), productCode)
    .query(`
      SELECT TOP (1)
        FTPdtCode,
        FTPdtName,
        FTPdtNameOth,
        FTPdtModel,
        FTPdtCate,
        FTPdtStyle,
        FTPdtOccasion,
        FTPdtMaterial,
        FTPdtColor,
        FNPdtStkQty,
        FCPdtSalePrice
      FROM dbo.TCNMTfyPdt
      WHERE FTPdtStaActive = '1'
        AND FTPdtCode = @productCode;
    `);

  logInfo('product.model', 'loaded product detail from SQL Server', {
    found: result.recordset.length > 0,
    productCode,
    durationMs: Date.now() - startedAt
  });

  return result.recordset[0] ? mapProductRecord(result.recordset[0]) : null;
}

export async function getProductsByCodes(productCodes) {
  const startedAt = Date.now();
  const codes = [...new Set(productCodes)]
    .map((code) => String(code).trim())
    .filter(Boolean)
    .slice(0, 5);

  if (codes.length === 0) return [];

  const pool = await connectSql();
  const request = pool.request();
  const placeholders = codes.map((code, index) => {
    const name = `productCode${index}`;
    request.input(name, sql.NVarChar(50), code);
    return `@${name}`;
  });

  const result = await request.query(`
    SELECT
      FTPdtCode,
      FTPdtName,
      FTPdtNameOth,
      FTPdtModel,
      FTPdtCate,
      FTPdtStyle,
      FTPdtOccasion,
      FTPdtMaterial,
      FTPdtColor,
      FNPdtStkQty,
      FCPdtSalePrice
    FROM dbo.TCNMTfyPdt
    WHERE FTPdtStaActive = '1'
      AND FTPdtCode IN (${placeholders.join(', ')});
  `);

  const byCode = new Map(
    result.recordset.map((record) => [record.FTPdtCode, mapProductRecord(record)])
  );

  logInfo('product.model', 'loaded products for comparison from SQL Server', {
    requested: codes.length,
    found: result.recordset.length,
    durationMs: Date.now() - startedAt
  });

  return codes.map((code) => byCode.get(code)).filter(Boolean);
}

export async function getProductTaxonomy() {
  const startedAt = Date.now();
  const pool = await connectSql();
  const result = await pool.request().query(`
    SELECT DISTINCT FTPdtCate AS value
    FROM dbo.TCNMTfyPdt
    WHERE FTPdtStaActive = '1' AND NULLIF(LTRIM(RTRIM(FTPdtCate)), '') IS NOT NULL;

    SELECT DISTINCT FTPdtStyle AS value
    FROM dbo.TCNMTfyPdt
    WHERE FTPdtStaActive = '1' AND NULLIF(LTRIM(RTRIM(FTPdtStyle)), '') IS NOT NULL;

    SELECT DISTINCT FTPdtOccasion AS value
    FROM dbo.TCNMTfyPdt
    WHERE FTPdtStaActive = '1' AND NULLIF(LTRIM(RTRIM(FTPdtOccasion)), '') IS NOT NULL;

    SELECT DISTINCT FTPdtMaterial AS value
    FROM dbo.TCNMTfyPdt
    WHERE FTPdtStaActive = '1' AND NULLIF(LTRIM(RTRIM(FTPdtMaterial)), '') IS NOT NULL;

    SELECT DISTINCT FTPdtColor AS value
    FROM dbo.TCNMTfyPdt
    WHERE FTPdtStaActive = '1' AND NULLIF(LTRIM(RTRIM(FTPdtColor)), '') IS NOT NULL;
  `);

  const taxonomy = {
    categories: mapTaxonomyValues(result.recordsets[0]),
    styles: mapTaxonomyValues(result.recordsets[1]),
    occasions: mapTaxonomyValues(result.recordsets[2]),
    materials: mapTaxonomyValues(result.recordsets[3]),
    colors: mapTaxonomyValues(result.recordsets[4])
  };

  logInfo('product.model', 'loaded product semantic taxonomy from SQL Server', {
    categories: taxonomy.categories.length,
    styles: taxonomy.styles.length,
    occasions: taxonomy.occasions.length,
    durationMs: Date.now() - startedAt
  });

  return taxonomy;
}

function mapProductRecord(record) {
  const code = record.FTPdtCode;
  const name = record.FTPdtName;
  const localName = record.FTPdtNameOth ?? '';
  const material = record.FTPdtMaterial ?? '';
  const color = record.FTPdtColor ?? '';
  const model = record.FTPdtModel ?? '';
  const category = record.FTPdtCate ?? '';
  const style = record.FTPdtStyle ?? '';
  const occasion = record.FTPdtOccasion ?? '';

  return {
    code,
    name,
    localName,
    model,
    category,
    style,
    occasion,
    material,
    color,
    stockQty: Number(record.FNPdtStkQty ?? 0),
    price: Number(record.FCPdtSalePrice),
    type: inferType({ code, name, localName, model, category }),
    keywords: buildKeywords({ code, name, localName, model, category, style, occasion, material, color }),
    tags: inferTags({ code, name, localName, model, category, style, occasion, color })
  };
}

function mapTaxonomyValues(records = []) {
  return records
    .map((record) => String(record.value ?? '').trim())
    .filter(Boolean)
    .sort((left, right) => left.localeCompare(right));
}

function inferType({ code, name, localName, model, category }) {
  const value = `${code} ${name} ${localName} ${model} ${category}`.toLowerCase();

  if (includesAny(value, ['ring', 'แหวน'])) return 'ring';
  if (includesAny(value, ['neck', 'pendant', 'สร้อย', 'หัวใจ'])) return 'necklace';
  if (includesAny(value, ['brace', 'กำไล', 'ข้อมือ'])) return 'bracelet';

  return 'jewelry';
}

function inferTags({ code, name, localName, model, category, style, occasion, color }) {
  const value = `${code} ${name} ${localName} ${model} ${category} ${style} ${occasion} ${color}`.toLowerCase();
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

function buildKeywords({ code, name, localName, model, category, style, occasion, material, color }) {
  const words = `${code} ${name} ${localName} ${model} ${category} ${style} ${occasion} ${material} ${color}`
    .toLowerCase()
    .split(/[\s\-_/()]+/)
    .filter((word) => word.length >= 2);

  return Array.from(new Set(words));
}

function includesAny(value, keywords) {
  return keywords.some((keyword) => value.includes(keyword));
}

function addLikeFilter({ request, where, field, name, value }) {
  if (!value) return;
  request.input(name, sql.NVarChar(120), `%${value}%`);
  where.push(`${field} LIKE @${name}`);
}

function addAnyLikeFilter({ request, where, field, name, values }) {
  const parts = values.map((value, index) => {
    const inputName = `${name}${index}`;
    request.input(inputName, sql.NVarChar(120), `%${value}%`);
    return `${field} LIKE @${inputName}`;
  });

  if (parts.length > 0) {
    where.push(`(${parts.join(' OR ')})`);
  }
}

function addOccasionRecipientFilter({ request, where, occasion, recipient }) {
  const parts = [];

  if (occasion) {
    request.input('occasion', sql.NVarChar(120), `%${occasion}%`);
    parts.push('FTPdtOccasion LIKE @occasion');
  }

  if (recipient) {
    request.input('recipient', sql.NVarChar(120), `%${recipient}%`);
    parts.push('FTPdtOccasion LIKE @recipient');
  }

  if (parts.length > 0) {
    where.push(`(${parts.join(' OR ')})`);
  }
}

function clampLimit(value) {
  if (!Number.isFinite(value)) return 5;
  return Math.min(Math.max(Math.trunc(value), 1), 10);
}

function clampOffset(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(Math.trunc(value), 0), 1000);
}

function getOrderBy(sortBy) {
  const allowed = {
    price_desc: 'FCPdtSalePrice DESC, FTPdtCode ASC',
    name_asc: 'FTPdtName ASC, FTPdtCode ASC',
    price_asc: 'FCPdtSalePrice ASC, FTPdtCode ASC'
  };

  return allowed[sortBy] ?? allowed.price_asc;
}

function summarizeFilters(filters) {
  return {
    minPrice: filters.minPrice ?? null,
    maxPrice: filters.maxPrice ?? null,
    category: filters.category ?? null,
    style: filters.style ?? null,
    occasion: filters.occasion ?? null,
    recipient: filters.recipient ?? null,
    material: filters.material ?? null,
    materials: filters.materials ?? null,
    color: filters.color ?? null,
    keyword: filters.keyword ?? null,
    inStockOnly: filters.inStockOnly ?? null,
    sortBy: filters.sortBy ?? null,
    limit: filters.limit ?? null,
    offset: filters.offset ?? null
  };
}
