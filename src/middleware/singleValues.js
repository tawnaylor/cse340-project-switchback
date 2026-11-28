import { AppError } from '../utils/AppError.js';

// Form fields that may legitimately repeat (checkbox groups).
const MULTI_VALUE_FIELDS = new Set(['terrainIds']);

// A field sent twice arrives as an array, and validators check each item, so it
// would otherwise pass validation and break the code that expects one string.
export function singleValueFields(req, res, next) {
  for (const [key, value] of Object.entries(req.body ?? {})) {
    if (Array.isArray(value) && !MULTI_VALUE_FIELDS.has(key)) {
      throw new AppError('There was a problem with your form. Please try again.', 400);
    }
  }
  next();
}
