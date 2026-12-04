import { Router } from 'express';
import * as admin from '../controllers/adminController.js';
import * as products from '../controllers/adminProductController.js';
import * as orders from '../controllers/adminOrderController.js';
import * as messages from '../controllers/adminMessageController.js';
import { requireRole } from '../middleware/auth.js';
import { loadProductForm } from '../middleware/productForm.js';
import { validate, validateOrFail, validateOrRedirect } from '../middleware/validate.js';
import { idParam } from '../validators/commonValidators.js';
import {
  roleChangeRules, productRules, variantRules, stockRules, variantParam, toggleParam,
  orderStatusRules, orderFilterRules, messageFilterRules, replyRules,
} from '../validators/adminValidators.js';

const router = Router();

// Everything under /admin requires the admin role.
router.use(requireRole('admin'));

router.get('/', admin.dashboard);

// Users
router.get('/users', admin.users);
router.post('/users/:id/role', idParam, roleChangeRules, validateOrFail, admin.updateUserRole);
router.post('/users/:id/active', idParam, admin.toggleUserActive);
router.post('/users/:id/delete', idParam, admin.deleteUser);

// Races (editing happens in the director screens, which admins can open for any race)
router.get('/races', admin.races);

// Reviews
router.get('/reviews', admin.reviews);
router.post('/reviews/:id/delete', idParam, admin.deleteReview);

// Products
const backToProduct = (req) => `/admin/products/${req.params.id}/edit`;
router.get('/products', products.list);
router.get('/products/new', loadProductForm, products.showNew);
router.post('/products', loadProductForm, productRules, validate('admin/product-form', 'New product'), products.create);
router.get('/products/:id/edit', idParam, loadProductForm, products.showEdit);
router.post('/products/:id', idParam, loadProductForm, productRules, validate('admin/product-form', 'Edit product'), products.update);
router.post('/products/:id/delete', idParam, products.remove);
router.post('/products/:id/toggle/:which', idParam, toggleParam, validateOrFail, products.toggle);
router.post('/products/:id/variants', idParam, variantRules, validateOrRedirect(backToProduct), products.addVariant);
router.post('/products/:id/variants/:variantId', idParam, variantParam, stockRules, validateOrRedirect(backToProduct), products.updateStock);
router.post('/products/:id/variants/:variantId/delete', idParam, variantParam, validateOrFail, products.deleteVariant);

// Orders
router.get('/orders', orderFilterRules, orders.list);
router.get('/orders/:id', idParam, orders.show);
router.post('/orders/:id/status', idParam, orderStatusRules, validateOrFail, orders.changeStatus);

// Contact inbox
router.get('/messages', messageFilterRules, messages.list);
router.get('/messages/:id', idParam, messages.show);
router.post('/messages/:id/reply', idParam, replyRules, validateOrRedirect((req) => `/admin/messages/${req.params.id}`), messages.reply);
router.post('/messages/:id/close', idParam, messages.close);

export default router;
