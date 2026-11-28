import { body } from 'express-validator';

export const contactRules = [
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2 to 100 characters.'),
  body('email').trim().isEmail().withMessage('Enter a valid email address.').bail().isLength({ max: 255 }).toLowerCase(),
  body('subject').trim().isLength({ min: 3, max: 150 }).withMessage('Subject must be 3 to 150 characters.'),
  body('message').trim().isLength({ min: 10, max: 2000 }).withMessage('Message must be 10 to 2000 characters.'),
];
