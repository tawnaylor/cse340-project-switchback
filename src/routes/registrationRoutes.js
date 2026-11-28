import { Router } from 'express';
import * as registrations from '../controllers/registrationController.js';
import { requireAuth } from '../middleware/auth.js';
import { idParam } from '../validators/commonValidators.js';

const router = Router();
router.post('/:id/cancel', requireAuth, idParam, registrations.cancel);
export default router;
