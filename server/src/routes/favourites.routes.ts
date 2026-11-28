import { Router } from 'express';
import {
  getFavourites,
  addFavourite,
  deleteFavourite,
} from '../controllers/favourites.controller.js';
import { validate } from '../middleware/validate.js';
import { createFavouriteSchema } from '../validators/contacts.schema.js';

const router = Router();

router.get('/', getFavourites);
router.post('/', validate(createFavouriteSchema), addFavourite);
router.delete('/:id', deleteFavourite);

export default router;
