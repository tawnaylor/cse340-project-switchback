import { Router } from 'express';
import * as races from '../controllers/raceController.js';
import * as registrations from '../controllers/registrationController.js';
import { requireAuth } from '../middleware/auth.js';
import { validateOrRedirect } from '../middleware/validate.js';
import { raceListRules, registerRules } from '../validators/raceValidators.js';
import { idParam } from '../validators/commonValidators.js';

const router = Router();

router.get('/', raceListRules, races.index);
router.get('/:id', idParam, races.show);
router.post(
  '/:id/register',
  requireAuth,
  idParam,
  registerRules,
  validateOrRedirect((req) => `/races/${req.params.id}`),
  registrations.create
);

export default router;
