import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as contact from '../controllers/contactController.js';
import { validate } from '../middleware/validate.js';
import { contactRules } from '../validators/contactValidators.js';
import { AppError } from '../utils/AppError.js';

const router = Router();

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, next) => next(new AppError('Too many messages. Please try again later.', 429)),
});

router.get('/contact', contact.show);
router.post('/contact', limiter, contactRules, validate('pages/contact', 'Contact us'), contact.submit);

export default router;
