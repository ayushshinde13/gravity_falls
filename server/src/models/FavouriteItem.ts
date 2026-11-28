import mongoose, { Schema, Document } from 'mongoose';

export interface IFavouriteItem extends Document {
  userId: string;
  label: string;
  category: string;
  price: number;
  aliases: string[];
}

const favouriteItemSchema = new Schema<IFavouriteItem>(
  {
    userId: { type: String, required: true, index: true },
    label: { type: String, required: true },
    category: { type: String, required: true },
    price: { type: Number, required: true },
    aliases: { type: [String], default: [] },
  },
  { timestamps: true }
);

export const FavouriteItem = mongoose.model<IFavouriteItem>('FavouriteItem', favouriteItemSchema);
