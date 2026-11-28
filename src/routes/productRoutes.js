import { Router } from 'express';
import * as products from '../controllers/productController.js';
import * as reviews from '../controllers/reviewController.js';
import { requireAuth } from '../middleware/auth.js';
import { validateOrRedirect } from '../middleware/validate.js';
import { listRules } from '../validators/productValidators.js';
import { reviewRules } from '../validators/reviewValidators.js';
import { idParam } from '../validators/commonValidators.js';

const router = Router();

router.get('/', listRules, products.index);
router.get('/:id', idParam, products.show);
router.post(
  '/:id/reviews',
  requireAuth,
  idParam,
  reviewRules,
  validateOrRedirect((req) => `/products/${req.params.id}#reviews`),
  reviews.create
);

export default router;
