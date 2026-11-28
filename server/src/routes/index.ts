import { Router } from 'express';
import healthRoutes from './health.routes.js';
import understandRoutes from './understand.routes.js';
import actionsRoutes from './actions.routes.js';
import contactsRoutes from './contacts.routes.js';
import remindersRoutes from './reminders.routes.js';
import favouritesRoutes from './favourites.routes.js';
import historyRoutes from './history.routes.js';
import usersRoutes from './users.routes.js';
import summaryRoutes from './summary.routes.js';
import voiceRoutes from './voice.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/understand', understandRoutes);
router.use('/actions', actionsRoutes);
router.use('/contacts', contactsRoutes);
router.use('/reminders', remindersRoutes);
router.use('/favourites', favouritesRoutes);
router.use('/history', historyRoutes);
router.use('/users', usersRoutes);
router.use('/summary', summaryRoutes);
router.use('/voice', voiceRoutes);

export default router;
