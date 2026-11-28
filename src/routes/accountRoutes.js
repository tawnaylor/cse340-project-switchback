import { Router } from 'express';
import * as account from '../controllers/accountController.js';
import { requireAuth } from '../middleware/auth.js';
import { validateOrRedirect } from '../middleware/validate.js';
import { nameRules, passwordRules } from '../validators/accountValidators.js';
import { idParam } from '../validators/commonValidators.js';

const router = Router();
router.use(requireAuth);

router.get('/', account.dashboard);
router.get('/orders/:id', idParam, account.showOrder);
router.get('/settings', account.settings);
router.post('/settings/name', nameRules, validateOrRedirect('/account/settings'), account.updateName);
router.post('/settings/password', passwordRules, validateOrRedirect('/account/settings'), account.updatePassword);

export default router;
