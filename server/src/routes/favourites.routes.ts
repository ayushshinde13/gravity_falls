import { Router } from 'express';
import {
  getFavourites,
  addFavourite,
  deleteFavourite,
} from '../controllers/favourites.controller.js';
import { validate, validateParams } from '../middleware/validate.js';
import { createFavouriteSchema, objectIdParamSchema } from '../validators/contacts.schema.js';

const router = Router();

router.get('/', getFavourites);
router.post('/', validate(createFavouriteSchema), addFavourite);
router.delete('/:id', validateParams(objectIdParamSchema), deleteFavourite);

export default router;
