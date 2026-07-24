import { HttpError } from './HttpError.js';

export function assertNonEmptyString(value, fieldName) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new HttpError(400, `${fieldName} is required`);
  }
}

export function assertPositiveNumber(value, fieldName) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new HttpError(400, `${fieldName} must be a positive number`);
  }
}

export function assertIntegerInRange(value, fieldName, minimum, maximum) {
  if (
    !Number.isInteger(value)
    || value < minimum
    || value > maximum
  ) {
    throw new HttpError(
      400,
      `${fieldName} must be an integer from ${minimum} to ${maximum}`
    );
  }
}
