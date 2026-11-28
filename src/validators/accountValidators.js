import { body } from 'express-validator';
import { nameRule } from './authValidators.js';

export const nameRules = [nameRule('firstName', 'First name'), nameRule('lastName', 'Last name')];

export const passwordRules = [
  body('currentPassword').notEmpty().withMessage('Enter your current password.'),
  body('newPassword')
    .isLength({ min: 8, max: 72 }).withMessage('New password must be 8 to 72 characters.').bail()
    .matches(/[A-Za-z]/).withMessage('New password must include a letter.').bail()
    .matches(/\d/).withMessage('New password must include a number.'),
  body('confirmPassword').custom((value, { req }) => value === req.body.newPassword).withMessage('Passwords do not match.'),
];
