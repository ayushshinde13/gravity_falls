import express, { Application } from 'express';
import helmet from 'helmet';
import { corsMiddleware } from './config/cors.js';
import { requestId } from './middleware/requestId.js';
import { rateLimiter } from './middleware/rateLimiter.js';
import { demoUser } from './middleware/demoUser.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import routes from './routes/index.js';

const app: Application = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(corsMiddleware);
app.use(requestId);
app.use(rateLimiter);
app.use(express.json());
app.use(demoUser);

// Mount API routes
app.use('/api', routes);

// Fallbacks
app.use(notFound);
app.use(errorHandler);

export default app;
