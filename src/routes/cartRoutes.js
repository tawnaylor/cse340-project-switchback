import { Router } from 'express';
import * as cart from '../controllers/cartController.js';
import { requireAuth } from '../middleware/auth.js';
import { validateOrRedirect } from '../middleware/validate.js';
import { addRules, updateRules, removeRules, checkoutRules } from '../validators/cartValidators.js';

const router = Router();

// Mounted at "/", so each route has its own requireAuth.
router.get('/cart', requireAuth, cart.show);
router.post('/cart/add', requireAuth, addRules, validateOrRedirect('/cart'), cart.add);
router.post('/cart/update', requireAuth, updateRules, validateOrRedirect('/cart'), cart.update);
router.post('/cart/remove', requireAuth, removeRules, validateOrRedirect('/cart'), cart.remove);

router.get('/checkout', requireAuth, cart.showCheckout);
router.post('/checkout', requireAuth, checkoutRules, validateOrRedirect('/checkout'), cart.placeOrder);

export default router;
