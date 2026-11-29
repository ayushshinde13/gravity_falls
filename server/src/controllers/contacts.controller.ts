import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { Contact } from '../models/Contact.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';

export const getContacts = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.userId || 'demo_user_kolkata';
  const contacts = await Contact.find({ userId });
  res.json({ success: true, count: contacts.length, data: contacts });
});

export const addContact = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.userId || 'demo_user_kolkata';
  const contact = await Contact.create({
    userId,
    ...req.body,
  });
  res.status(201).json({ success: true, data: contact });
});

export const deleteContact = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.userId || 'demo_user_kolkata';
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    throw ApiError.badRequest('Invalid ID format');
  }
  const deleted = await Contact.findOneAndDelete({ _id: id, userId });
  if (!deleted) {
    throw ApiError.notFound('Contact not found');
  }
  res.json({ success: true, message: 'Contact deleted successfully' });
});
