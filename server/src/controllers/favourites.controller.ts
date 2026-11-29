import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { FavouriteItem } from '../models/FavouriteItem.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';

export const getFavourites = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.userId || 'demo_user_kolkata';
  const favourites = await FavouriteItem.find({ userId });
  res.json({ success: true, count: favourites.length, data: favourites });
});

export const addFavourite = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.userId || 'demo_user_kolkata';
  const item = await FavouriteItem.create({
    userId,
    ...req.body,
  });
  res.status(201).json({ success: true, data: item });
});

export const deleteFavourite = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.userId || 'demo_user_kolkata';
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    throw ApiError.badRequest('Invalid ID format');
  }
  const deleted = await FavouriteItem.findOneAndDelete({ _id: id, userId });
  if (!deleted) {
    throw ApiError.notFound('Favourite item not found');
  }
  res.json({ success: true, message: 'Favourite item deleted successfully' });
});
