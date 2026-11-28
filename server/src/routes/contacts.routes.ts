import { Router } from 'express';
import {
  getContacts,
  addContact,
  deleteContact,
} from '../controllers/contacts.controller.js';
import { validate } from '../middleware/validate.js';
import { createContactSchema } from '../validators/contacts.schema.js';

const router = Router();

router.get('/', getContacts);
router.post('/', validate(createContactSchema), addContact);
router.delete('/:id', deleteContact);

export default router;
