import { Router } from 'express';
import {
  getReminders,
  addReminder,
  deleteReminder,
} from '../controllers/reminders.controller.js';
import { validate } from '../middleware/validate.js';
import { createReminderSchema } from '../validators/contacts.schema.js';

const router = Router();

router.get('/', getReminders);
router.post('/', validate(createReminderSchema), addReminder);
router.delete('/:id', deleteReminder);

export default router;
