import { Router } from 'express';
import {
  getReminders,
  addReminder,
  deleteReminder,
} from '../controllers/reminders.controller.js';
import { validate, validateParams } from '../middleware/validate.js';
import { createReminderSchema, objectIdParamSchema } from '../validators/contacts.schema.js';

const router = Router();

router.get('/', getReminders);
router.post('/', validate(createReminderSchema), addReminder);
router.delete('/:id', validateParams(objectIdParamSchema), deleteReminder);

export default router;
