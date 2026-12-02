import path from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { authRouter } from './routes/authRoutes.js';
import { publicRouter } from './routes/publicRoutes.js';
import { adminRouter } from './routes/adminRoutes.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use(
    cors({
      origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true,
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '4mb' }));

  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));
  // Serve static product illustrations from apps/web/public/images if present (so mobile app can also fetch /images/...)
  const webImagesPath = path.resolve(process.cwd(), '../web/public/images');
  app.use('/images', express.static(webImagesPath));

  app.use('/api/auth', authRouter);
  app.use('/api', publicRouter);
  app.use('/api/admin', adminRouter);

  return app;
}
