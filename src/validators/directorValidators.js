import { body, param } from 'express-validator';
import { RACE_DIFFICULTIES, RACE_STATUSES, DIRECTOR_REG_STATUSES } from '../config/constants.js';

const dateRule = (field, label) => body(field).isDate({ format: 'YYYY-MM-DD', strictMode: true }).withMessage(`Enter a valid ${label}.`);

export const raceRules = [
  body('name').trim().isLength({ min: 3, max: 150 }).withMessage('Race name must be 3 to 150 characters.'),
  body('description').trim().isLength({ max: 5000 }).withMessage('Description is too long.'),
  dateRule('raceDate', 'race date'),
  body('startTime').optional({ values: 'falsy' }).matches(/^([01]\d|2[0-3]):[0-5]\d$/).withMessage('Start time must look like 07:30.'),
  body('locationName').trim().isLength({ min: 2, max: 150 }).withMessage('Location is required.'),
  body('city').trim().isLength({ min: 2, max: 80 }).withMessage('City is required.'),
  body('state').trim().toUpperCase().matches(/^[A-Z]{2}$/).withMessage('State must be a 2-letter code.'),
  body('difficulty').isIn(RACE_DIFFICULTIES).withMessage('Choose a difficulty.'),
  body('elevationGainFt').optional({ values: 'falsy' }).isInt({ min: 0, max: 100000 }).withMessage('Elevation gain must be 0 or more.').toInt(),
  body('registrationDeadline').optional({ values: 'falsy' }).isDate({ format: 'YYYY-MM-DD', strictMode: true }).withMessage('Enter a valid registration deadline.')
    .bail()
    .custom((value, { req }) => !req.body.raceDate || value <= req.body.raceDate).withMessage('The deadline cannot be after the race date.'),
  body('terrainIds').optional().toArray(),
  body('terrainIds.*').isInt({ min: 1 }).toInt(),
  body('directorId').optional({ values: 'falsy' }).isInt({ min: 1 }).toInt(),
];

export const statusRules = [body('status').isIn(RACE_STATUSES).withMessage('Invalid status.')];

export const distanceParam = param('distanceId').isInt({ min: 1, max: 2147483647 }).withMessage('Invalid distance.').toInt();

export const distanceRules = [
  body('label').trim().isLength({ min: 1, max: 40 }).withMessage('Distance label is required (like 50K).'),
  body('distanceKm').isFloat({ min: 0.1, max: 999 }).withMessage('Distance must be between 0.1 and 999 km.').toFloat(),
  body('price').isFloat({ min: 0, max: 10000 }).withMessage('Price must be between 0 and 10000.').toFloat(),
  body('capacity').isInt({ min: 1, max: 5000 }).withMessage('Capacity must be 1 to 5000.').toInt(),
  body('cutoffHours').optional({ values: 'falsy' }).isFloat({ min: 0.1, max: 99 }).withMessage('Cutoff must be between 0.1 and 99 hours.').toFloat(),
];

export const registrationStatusRules = [
  body('status').isIn(DIRECTOR_REG_STATUSES).withMessage('Invalid registration status.'),
];
