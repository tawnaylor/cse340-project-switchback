import { Router } from 'express';
import * as director from '../controllers/directorController.js';
import { requireRole } from '../middleware/auth.js';
import { loadRaceForm } from '../middleware/raceForm.js';
import { validate, validateOrFail, validateOrRedirect } from '../middleware/validate.js';
import { idParam } from '../validators/commonValidators.js';
import {
  raceRules, statusRules, distanceRules, distanceParam, registrationStatusRules,
} from '../validators/directorValidators.js';

const router = Router();
router.use(requireRole('director', 'admin'));

const backToEdit = (req) => `/director/races/${req.params.id}/edit`;

router.get('/', director.dashboard);

router.get('/races/new', loadRaceForm, director.showNew);
router.post('/races', loadRaceForm, raceRules, validate('director/race-form', 'New race'), director.create);

router.get('/races/:id/edit', idParam, loadRaceForm, director.showEdit);
router.post('/races/:id', idParam, loadRaceForm, raceRules, validate('director/race-form', 'Edit race'), director.update);
router.post('/races/:id/delete', idParam, director.remove);
router.post('/races/:id/status', idParam, statusRules, validateOrFail, director.changeStatus);

router.post('/races/:id/distances', idParam, distanceRules, validateOrRedirect(backToEdit), director.addDistance);
router.post('/races/:id/distances/:distanceId', idParam, distanceParam, distanceRules, validateOrRedirect(backToEdit), director.updateDistance);
router.post('/races/:id/distances/:distanceId/delete', idParam, distanceParam, validateOrFail, director.deleteDistance);

router.get('/races/:id/roster', idParam, director.roster);
router.post('/registrations/:id/status', idParam, registrationStatusRules, validateOrFail, director.updateRegistration);

export default router;
