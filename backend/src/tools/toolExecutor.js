import { logInfo } from '../utils/logger.js';
import { HttpError } from '../utils/HttpError.js';
import { resolveSearchArguments } from '../agent/searchNavigation.js';
import { runPolicyTool } from './policyTools.js';
import { runProductTool } from './productTools.js';
import { runOrderTool } from './orderTools.js';

export async function executeTool(plan, context = {}) {
  const toolName = plan.toolName;
  const args = resolveArguments(plan, context);

  logInfo('tool.executor', 'executing agent tool', {
    toolName,
    args: summarizeArgs(args)
  });

  if (toolName === 'getPolicy') {
    return runPolicyTool(args);
  }

  const orderResult = await runOrderTool(toolName, args, context);

  if (orderResult) {
    return orderResult;
  }

  const productResult = await runProductTool(toolName, args);

  if (productResult) {
    return productResult;
  }

  throw new HttpError(502, `AI planner selected an unsupported tool: ${toolName}`);
}

function resolveArguments(plan, context) {
  const args = { ...(plan.arguments ?? {}) };

  if (plan.toolName !== 'searchProducts') {
    return args;
  }

  return resolveSearchArguments(args, context.conversationState);
}

function summarizeArgs(args) {
  return {
    intent: args.intent ?? null,
    minPrice: args.minPrice ?? null,
    maxPrice: args.maxPrice ?? null,
    category: args.category ?? null,
    style: args.style ?? null,
    occasion: args.occasion ?? null,
    recipient: args.recipient ?? null,
    material: args.material ?? null,
    materials: args.materials ?? null,
    inStockOnly: args.inStockOnly ?? null,
    topic: args.topic ?? null,
    productCode: args.productCode ?? null,
    productCodes: args.productCodes ?? null,
    navigationMode: args.navigationMode ?? null,
    quantity: args.quantity ?? null,
    paymentMethod: args.paymentMethod ?? null,
    hasCustomerName: Boolean(args.customerName),
    hasCustomerPhone: Boolean(args.customerPhone),
    hasDeliveryAddress: Boolean(args.deliveryAddress),
    limit: args.limit ?? null
  };
}
