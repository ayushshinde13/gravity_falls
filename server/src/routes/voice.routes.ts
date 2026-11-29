import express, { Router } from 'express';
import {
  getVoiceStatus,
  getVoiceToken,
  synthesizeVoice,
  transcribeVoice,
} from '../controllers/voice.controller.js';

const router = Router();

router.get('/status', getVoiceStatus);
router.get('/token', getVoiceToken);
router.post(
  '/transcribe',
  express.raw({ type: ['audio/*', 'application/octet-stream'], limit: '10mb' }),
  transcribeVoice
);
router.post('/tts', synthesizeVoice);

export default router;
