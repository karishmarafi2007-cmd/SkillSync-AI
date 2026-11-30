import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import connectDB from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import skillRoutes from './routes/skillRoutes.js';
import resumeRoutes from './routes/resumeRoutes.js';
import analysisRoutes from './routes/analysisRoutes.js';
import recommendationRoutes from './routes/recommendationRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import featureRoutes from './routes/featureRoutes.js';
import errorHandler from './middleware/errorHandler.js';

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;
const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
let databaseConnected = false;

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)
      || (process.env.NODE_ENV !== 'production' && !allowedOrigins.length)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
const profileUploadDirectory = path.join(process.cwd(), 'uploads', 'profiles');
fs.mkdirSync(profileUploadDirectory, { recursive: true });
app.use('/uploads/profiles', express.static(profileUploadDirectory, { dotfiles: 'deny', index: false }));

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'SkillSync AI backend is running.',
    persistence: databaseConnected ? 'mongodb' : 'in-memory-fallback',
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/skills', skillRoutes);
app.use('/api/resumes', resumeRoutes);
app.use('/api/analysis', analysisRoutes);
app.use('/api/recommendations', recommendationRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/features', featureRoutes);

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found.' });
});

app.use(errorHandler);

const startServer = async () => {
  if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET must be configured in production.');
  }
  if (process.env.NODE_ENV === 'production' && !process.env.MONGO_URI) {
    throw new Error('MONGO_URI must be configured in production to prevent loss of user data.');
  }
  if (!process.env.JWT_SECRET) {
    console.warn('JWT_SECRET is unset. Development login tokens will expire when the backend restarts.');
  }
  databaseConnected = await connectDB();
  if (process.env.NODE_ENV === 'production' && !databaseConnected) {
    throw new Error('MongoDB is unavailable. The backend will not start with in-memory storage in production.');
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`SkillSync AI backend running on http://localhost:${port}`);
  });
};

startServer().catch((error) => {
  console.error(`SkillSync AI failed to start: ${error.message}`);
  process.exitCode = 1;
});
