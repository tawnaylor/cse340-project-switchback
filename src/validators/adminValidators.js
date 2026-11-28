import { body, query, param } from 'express-validator';
import { ROLES, ORDER_STATUSES } from '../config/constants.js';

export const roleChangeRules = [
  param('id').isInt({ min: 1 }).withMessage('Invalid user.').toInt(),
  body('role').isIn(ROLES).withMessage('Invalid role.'),
];

export const productRules = [
  body('name').trim().isLength({ min: 3, max: 150 }).withMessage('Name must be 3 to 150 characters.'),
  body('categoryId').isInt({ min: 1 }).withMessage('Choose a category.').toInt(),
  body('brandId').optional({ values: 'falsy' }).isInt({ min: 1 }).toInt(),
  body('description').trim().isLength({ max: 5000 }).withMessage('Description is too long.'),
  body('price').isFloat({ min: 0, max: 10000 }).withMessage('Price must be between 0 and 10000.').toFloat(),
  body('imageUrl').optional({ values: 'falsy' }).trim().isLength({ max: 500 })
    .matches(/^(\/images\/[\w\-./]+|https:\/\/\S+)$/).withMessage('Image must be /images/... or an https:// link.'),
  body('dropMm').optional({ values: 'falsy' }).isInt({ min: 0, max: 30 }).withMessage('Drop must be 0 to 30 mm.'),
  body('lugDepthMm').optional({ values: 'falsy' }).isFloat({ min: 0, max: 20 }).withMessage('Lug depth must be 0 to 20 mm.'),
  body('weightOz').optional({ values: 'falsy' }).isFloat({ min: 0, max: 100 }).withMessage('Weight must be 0 to 100 oz.'),
  body('terrainIds').optional().toArray(),
  body('terrainIds.*').isInt({ min: 1 }).toInt(),
];

export const variantRules = [
  body('size').trim().isLength({ min: 1, max: 20 }).withMessage('Size is required.'),
  body('stock').isInt({ min: 0, max: 100000 }).withMessage('Stock must be 0 or more.').toInt(),
];
export const stockRules = [body('stock').isInt({ min: 0, max: 100000 }).withMessage('Stock must be 0 or more.').toInt()];
export const variantParam = param('variantId').isInt({ min: 1, max: 2147483647 }).withMessage('Invalid size.').toInt();
export const toggleParam = param('which').isIn(['active', 'featured']).withMessage('Invalid toggle.');

export const orderStatusRules = [
  body('status').isIn(ORDER_STATUSES).withMessage('Invalid status.'),
  body('note').optional({ values: 'falsy' }).trim().isLength({ max: 300 }).withMessage('Note is too long.'),
];
export const orderFilterRules = [query('status').optional({ values: 'falsy' }).isIn(ORDER_STATUSES)];

export const messageFilterRules = [query('status').optional({ values: 'falsy' }).isIn(['received', 'replied', 'closed'])];
export const replyRules = [body('reply').trim().isLength({ min: 2, max: 2000 }).withMessage('Reply must be 2 to 2000 characters.')];
