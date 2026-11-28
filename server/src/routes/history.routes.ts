import { Router } from 'express';
import { getHistory, deleteHistory } from '../controllers/history.controller.js';

const router = Router();

router.get('/', getHistory);
router.delete('/', deleteHistory);

export default router;
