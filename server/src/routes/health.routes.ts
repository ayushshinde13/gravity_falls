import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';

const router = Router();

router.get('/', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'sahayak-backend',
    timestamp: new Date().toISOString(),
    database: mongoose.connection.readyState === 1,
  });
});

export default router;
