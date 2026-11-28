import mongoose, { Schema, Document } from 'mongoose';

export interface IContact extends Document {
  userId: string;
  name: string;
  relation: string;
  phone: string;
  aliases: string[];
  isEmergency: boolean;
}

const contactSchema = new Schema<IContact>(
  {
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    relation: { type: String, required: true },
    phone: { type: String, required: true },
    aliases: { type: [String], default: [] },
    isEmergency: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Contact = mongoose.model<IContact>('Contact', contactSchema);
