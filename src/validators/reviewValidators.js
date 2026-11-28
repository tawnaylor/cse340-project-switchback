import { body } from 'express-validator';

const LINK = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|co|ru|xyz|info|biz|shop|top)\b)/i;
const SPAM = /\b(buy now|click here|free money|casino|viagra|crypto|work from home|visit my|dm me)\b/i;

const noSpam = (label) => (value) => {
  if (LINK.test(value)) throw new Error(`${label} cannot contain links.`);
  if (SPAM.test(value)) throw new Error(`${label} looks like spam.`);
  return true;
};

export const reviewRules = [
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Choose a rating from 1 to 5.').toInt(),
  body('title').trim()
    .isLength({ min: 3, max: 100 }).withMessage('Title must be 3 to 100 characters.').bail()
    .custom(noSpam('Title')),
  body('body').trim()
    .isLength({ min: 10, max: 2000 }).withMessage('Review must be 10 to 2000 characters.').bail()
    .custom(noSpam('Review')),
];
