import { Router } from 'express';
import homeRoutes from './homeRoutes.js';
import authRoutes from './authRoutes.js';
import adminRoutes from './adminRoutes.js';
import productRoutes from './productRoutes.js';
import reviewRoutes from './reviewRoutes.js';
import contactRoutes from './contactRoutes.js';
import cartRoutes from './cartRoutes.js';
import accountRoutes from './accountRoutes.js';
import raceRoutes from './raceRoutes.js';
import registrationRoutes from './registrationRoutes.js';
import directorRoutes from './directorRoutes.js';

// One place that lists every route group. app.js only needs to mount this.
// As you build more features, add their routers here.
const router = Router();

router.use('/', homeRoutes);
router.use('/', authRoutes);
router.use('/admin', adminRoutes);
router.use('/products', productRoutes);
router.use('/reviews', reviewRoutes);
router.use('/', contactRoutes);
router.use('/', cartRoutes);
router.use('/account', accountRoutes);
router.use('/races', raceRoutes);
router.use('/registrations', registrationRoutes);
router.use('/director', directorRoutes);

export default router;
