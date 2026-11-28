import mongoose, { Schema, Document } from 'mongoose';

export interface IUser {
  _id: string;
  name: string;
  preferredLanguage: 'bn' | 'hi' | 'en';
  homeAddress: string;
  cescConsumerId: string;
  voiceRate: number;
}

const userSchema = new Schema<IUser>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true },
    preferredLanguage: {
      type: String,
      enum: ['bn', 'hi', 'en'],
      default: 'bn',
      required: true,
    },
    homeAddress: { type: String, required: true },
    cescConsumerId: { type: String, required: true },
    voiceRate: { type: Number, default: 0.86 },
  },
  { timestamps: true }
);

export const User = mongoose.model<IUser>('User', userSchema);
