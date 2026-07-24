import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectSql } from '../src/config/db.js';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = path.resolve(scriptDir, '../src/models/schema.sql');
const schema = await fs.readFile(schemaPath, 'utf8');
const batches = schema
  .split(/^\s*GO\s*$/gim)
  .map((batch) => batch.trim())
  .filter(Boolean);
const pool = await connectSql();

for (const batch of batches) {
  await pool.request().batch(batch);
}

console.log(`Applied ${batches.length} schema batches from ${schemaPath}`);
await pool.close();
