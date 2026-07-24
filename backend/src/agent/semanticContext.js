import { getProductTaxonomy } from '../models/productModel.js';
import { logError } from '../utils/logger.js';

const CACHE_TTL_MS = 5 * 60 * 1000;
let cachedTaxonomy = null;
let cachedAt = 0;

export async function getSemanticContext() {
  if (cachedTaxonomy && Date.now() - cachedAt < CACHE_TTL_MS) {
    return cachedTaxonomy;
  }

  try {
    cachedTaxonomy = await getProductTaxonomy();
    cachedAt = Date.now();
    return cachedTaxonomy;
  } catch (error) {
    logError('semantic.context', 'failed to load runtime taxonomy', {
      message: error?.message ?? 'unknown error'
    });

    return {};
  }
}
