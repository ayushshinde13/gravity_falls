import { Request, Response, NextFunction } from 'express';
import { User, IUser } from '../models/User.js';

export const FIXED_DEMO_USER_ID = 'demo_user_kolkata';

declare global {
  namespace Express {
    interface Request {
      user?: IUser;
      userId?: string;
    }
  }
}

export async function demoUser(req: Request, res: Response, next: NextFunction): Promise<void> {
  req.userId = FIXED_DEMO_USER_ID;
  try {
    let user = await User.findById(FIXED_DEMO_USER_ID);
    if (!user) {
      user = new User({
        _id: FIXED_DEMO_USER_ID,
        name: 'Demo User (Gariahat)',
        preferredLanguage: 'bn',
        homeAddress: 'Gariahat, Kolkata',
        cescConsumerId: 'CESC-700019',
        voiceRate: 0.86,
      });
    }
    req.user = user;
  } catch {
    req.user = {
      _id: FIXED_DEMO_USER_ID,
      name: 'Demo User (Gariahat)',
      preferredLanguage: 'bn',
      homeAddress: 'Gariahat, Kolkata',
      cescConsumerId: 'CESC-700019',
      voiceRate: 0.86,
    } as any;
  }
  next();
}
