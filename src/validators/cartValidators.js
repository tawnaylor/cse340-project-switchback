import { body } from 'express-validator';
import { MAX_QTY } from '../config/constants.js';

const variantId = body('variantId').isInt({ min: 1, max: 2147483647 }).withMessage('Choose a size.').toInt();

export const addRules = [
  variantId,
  body('quantity').isInt({ min: 1, max: MAX_QTY }).withMessage(`Quantity must be 1 to ${MAX_QTY}.`).toInt(),
];
export const updateRules = [
  variantId,
  body('quantity').isInt({ min: 0, max: MAX_QTY }).withMessage(`Quantity must be 0 to ${MAX_QTY}.`).toInt(),
];
export const removeRules = [variantId];

export const checkoutRules = [
  body('shippingName').trim().isLength({ min: 2, max: 100 }).withMessage('Enter the name for shipping.'),
  body('shippingAddress').trim().isLength({ min: 10, max: 300 }).withMessage('Enter your full shipping address.'),
];
