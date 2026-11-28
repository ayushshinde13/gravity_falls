import { Router } from 'express';
import { getMe, updateMe } from '../controllers/users.controller.js';
import { validate } from '../middleware/validate.js';
import { updateUserSchema } from '../validators/contacts.schema.js';

const router = Router();

router.get('/me', getMe);
router.patch('/me', validate(updateUserSchema), updateMe);

export default router;
