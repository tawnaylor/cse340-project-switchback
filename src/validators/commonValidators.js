import { param, validationResult } from 'express-validator';
import { AppError } from '../utils/AppError.js';

// Use on any route with :id. A bad id is a 404, never a database error.
export const idParam = [
  param('id').isInt({ min: 1, max: 2147483647 }).toInt(),
  (req, res, next) => {
    if (!validationResult(req).isEmpty()) throw new AppError('We could not find that page.', 404);
    next();
  },
];
