import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import multer from 'multer';
import path from 'path';
import { pathToFileURL } from 'url';
import { UPLOADS_DIR } from './middleware/uploadMiddleware.js';
import adminRoutes from './routes/adminRoutes.js';
import authRoutes from './routes/authRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import claimRoutes from './routes/claimRoutes.js';
import itemRoutes from './routes/itemRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import studentRoutes from './routes/studentRoutes.js';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 5000);
const rawClientUrls = process.env.CLIENT_URL || 'http://localhost:5173,http://localhost:3000';
const allowedOrigins = rawClientUrls
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS policy.'));
    },
    credentials: false,
  })
);
app.use(express.json({ limit: '1mb' }));

// Local upload directory for development.
// Note: For production cloud deployments, replace disk storage with durable object storage (e.g., S3 or GCS).
app.use(
  '/uploads',
  express.static(UPLOADS_DIR, {
    fallthrough: false,
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  })
);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'findit-api' });
});

app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/claims', claimRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/student', studentRoutes);
app.use('/api/admin', adminRoutes);

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'Uploaded image exceeds the maximum allowed size.' });
    }
    return res.status(400).json({ error: err.message });
  }

  if (err?.code === '22P02') {
    return res.status(400).json({ error: 'Invalid identifier or parameter format.' });
  }

  const statusCode = err.statusCode || (err.message === 'Origin not allowed by CORS policy.' ? 403 : 500);
  if (statusCode >= 500) {
    console.error('Server error:', err);
  }
  return res.status(statusCode).json({
    error: statusCode >= 500 ? 'Internal server error. Verify database and server configuration.' : err.message,
  });
});

const isMainEntry =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMainEntry) {
  app.listen(PORT, () => {
    console.log(`FindIt backend server listening on http://localhost:${PORT}`);
  });
}

export default app;
