import app from './app.js';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { logger } from './utils/logger.js';

async function bootstrap() {
  await connectDB();

  app.listen(env.PORT, () => {
    logger.info(`Sahayak backend server running on port ${env.PORT}`);
    logger.info(`Client allowed from: ${env.CLIENT_URL}`);
  });
}

bootstrap().catch((err) => {
  logger.error('Failed to start server:', err);
  process.exit(1);
});
