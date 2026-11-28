import { Router } from 'express';
import * as reviews from '../controllers/reviewController.js';
import { requireAuth } from '../middleware/auth.js';
import { validateOrRedirect } from '../middleware/validate.js';
import { reviewRules } from '../validators/reviewValidators.js';
import { idParam } from '../validators/commonValidators.js';

const router = Router();
router.use(requireAuth);

router.get('/:id/edit', idParam, reviews.showEdit);
router.post('/:id', idParam, reviewRules, validateOrRedirect((req) => `/reviews/${req.params.id}/edit`), reviews.update);
router.post('/:id/delete', idParam, reviews.remove);

export default router;
