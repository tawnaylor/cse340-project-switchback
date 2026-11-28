import { body, query } from 'express-validator';
import { RACE_DIFFICULTIES } from '../config/constants.js';

export const raceListRules = [
  query('q').optional({ values: 'falsy' }).isString().trim().isLength({ max: 60 }),
  query('terrain').optional({ values: 'falsy' }).isString().trim().matches(/^[a-z0-9-]+$/),
  query('difficulty').optional({ values: 'falsy' }).isIn(RACE_DIFFICULTIES),
  query('page').optional({ values: 'falsy' }).isInt({ min: 1, max: 1000 }).toInt(),
];

export const registerRules = [
  body('distanceId').isInt({ min: 1, max: 2147483647 }).withMessage('Choose a distance.').toInt(),
  body('waiver').equals('on').withMessage('You must accept the waiver to register.'),
  body('emergencyName').trim().isLength({ min: 2, max: 100 }).withMessage('Enter an emergency contact name.'),
  body('emergencyPhone').trim().matches(/^[0-9+()\-\s.]{7,30}$/).withMessage('Enter a valid emergency contact phone number.'),
];
