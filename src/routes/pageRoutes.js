import { Router } from 'express';
import * as pages from '../controllers/pageController.js';
import { requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/director', requireRole('director', 'admin'), pages.directorDashboard);

export default router;
