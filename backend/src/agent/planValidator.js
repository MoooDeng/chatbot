import { TOOL_CATALOG } from './semanticCatalog.js';
import { HttpError } from '../utils/HttpError.js';

const SCOPES = new Set(['in_scope', 'out_of_scope', 'needs_clarification']);
const LANGUAGES = new Set(['th', 'en']);

export function validateAgentPlan(rawPlan) {
  if (!rawPlan || typeof rawPlan !== 'object' || Array.isArray(rawPlan)) {
    throw invalidPlan('Planner response must be a JSON object.');
  }

  const scope = SCOPES.has(rawPlan.scope) ? rawPlan.scope : null;
  const toolName = typeof rawPlan.toolName === 'string' && TOOL_CATALOG[rawPlan.toolName]
    ? rawPlan.toolName
    : null;

  if (!scope || !toolName) {
    throw invalidPlan('Planner selected an invalid scope or tool.');
  }

  if (scope !== 'in_scope' && toolName !== 'none') {
    throw invalidPlan('A blocked or unclear request cannot execute a data tool.');
  }

  const intent = cleanText(rawPlan.intent, 80) ?? 'unknown';
  const language = LANGUAGES.has(rawPlan.language) ? rawPlan.language : 'th';
  const confidence = clampConfidence(rawPlan.confidence);
  const args = validateArguments(toolName, rawPlan.arguments);
  if (toolName === 'searchProducts' && !args.navigationMode) {
    args.navigationMode = Number(args.offset) > 0
      ? 'show_more'
      : 'new_search';
  }
  const directAnswer = cleanText(rawPlan.directAnswer, 1500);

  if (toolName === 'none' && !directAnswer) {
    throw invalidPlan('A plan without a data tool must include directAnswer.');
  }

  return {
    scope,
    inScope: scope !== 'out_of_scope',
    needsClarification: scope === 'needs_clarification',
    confidence,
    intent,
    toolName,
    arguments: args,
    directAnswer: toolName === 'none' ? directAnswer : null,
    language
  };
}

function validateArguments(toolName, rawArguments) {
  const definition = TOOL_CATALOG[toolName];
  const source = rawArguments && typeof rawArguments === 'object' && !Array.isArray(rawArguments)
    ? rawArguments
    : {};
  const result = {};

  for (const [name, rule] of Object.entries(definition.arguments)) {
    const value = source[name];

    if (value === undefined || value === null || value === '') {
      if (rule.required) {
        throw invalidPlan(`Missing required argument: ${name}`);
      }
      continue;
    }

    result[name] = validateValue(name, value, rule);
  }

  return result;
}

function validateValue(name, value, rule) {
  if (rule.type === 'number' || rule.type === 'integer') {
    const number = Number(value);
    if (!Number.isFinite(number)) throw invalidPlan(`${name} must be numeric.`);

    const normalized = rule.type === 'integer' ? Math.trunc(number) : number;
    if (rule.minimum !== undefined && normalized < rule.minimum) {
      throw invalidPlan(`${name} is below its allowed minimum.`);
    }
    if (rule.maximum !== undefined && normalized > rule.maximum) {
      throw invalidPlan(`${name} exceeds its allowed maximum.`);
    }
    return normalized;
  }

  if (rule.type === 'boolean') {
    if (typeof value !== 'boolean') throw invalidPlan(`${name} must be boolean.`);
    return value;
  }

  if (rule.type === 'array') {
    if (!Array.isArray(value)) throw invalidPlan(`${name} must be an array.`);
    if (value.length < rule.minimumItems || value.length > rule.maximumItems) {
      throw invalidPlan(`${name} contains an invalid number of items.`);
    }

    const items = [...new Set(value.map((item) => {
      if (rule.itemType === 'string') {
        const text = cleanText(item, 50);
        if (!text) throw invalidPlan(`${name} contains an invalid item.`);
        return text;
      }
      return item;
    }))];

    if (items.length < rule.minimumItems) {
      throw invalidPlan(`${name} must contain enough unique items.`);
    }

    return items;
  }

  const text = cleanText(value, rule.maxLength ?? 120);
  if (!text) throw invalidPlan(`${name} must be text.`);

  const normalized = text.toLowerCase();
  if (rule.enum && !rule.enum.includes(normalized)) {
    throw invalidPlan(`${name} is not an allowed value.`);
  }

  return rule.enum ? normalized : text;
}

function cleanText(value, maxLength) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text ? text.slice(0, maxLength) : null;
}

function clampConfidence(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0.5;
  return Math.min(Math.max(number, 0), 1);
}

function invalidPlan(message) {
  return new HttpError(502, `AI planner returned an invalid plan: ${message}`);
}
