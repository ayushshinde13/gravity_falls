import { Router } from 'express';
import {
  getContacts,
  addContact,
  deleteContact,
} from '../controllers/contacts.controller.js';
import { validate, validateParams } from '../middleware/validate.js';
import { createContactSchema, objectIdParamSchema } from '../validators/contacts.schema.js';

const router = Router();

router.get('/', getContacts);
router.post('/', validate(createContactSchema), addContact);
router.delete('/:id', validateParams(objectIdParamSchema), deleteContact);

export default router;
