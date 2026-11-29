import { Router } from 'express';
import { createAction, confirmAction, cancelAction } from '../controllers/actions.controller.js';
import { validate, validateParams } from '../middleware/validate.js';
import { actionParamSchema, createActionSchema } from '../validators/actions.schema.js';

const router = Router();

router.post('/', validate(createActionSchema), createAction);
router.post('/:id/confirm', validateParams(actionParamSchema), confirmAction);
router.post('/:id/cancel', validateParams(actionParamSchema), cancelAction);

export default router;
