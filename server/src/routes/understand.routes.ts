import { Router } from 'express';
import { understand } from '../controllers/understand.controller.js';
import { validate } from '../middleware/validate.js';
import { understandRequestSchema } from '../validators/understand.schema.js';

const router = Router();

router.post('/', validate(understandRequestSchema), understand);

export default router;
