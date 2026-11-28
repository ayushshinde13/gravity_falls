import { Router } from 'express';
import { confirmAction, cancelAction } from '../controllers/actions.controller.js';

const router = Router();

router.post('/:id/confirm', confirmAction);
router.post('/:id/cancel', cancelAction);

export default router;
