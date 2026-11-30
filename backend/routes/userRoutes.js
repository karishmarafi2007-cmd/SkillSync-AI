import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { randomUUID } from 'crypto';
import {
  getUserProfile,
  updateProfileImage,
  updateUserOnboarding,
  updateUserProfile,
} from '../controllers/userController.js';
import asyncHandler from '../middleware/asyncHandler.js';
import protect from '../middleware/auth.js';

const router = express.Router();
const profileDirectory = path.join(process.cwd(), 'uploads', 'profiles');
fs.mkdirSync(profileDirectory, { recursive: true });
const avatarUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, profileDirectory),
    filename: (req, file, cb) => cb(null, `${randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const allowed = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
    };
    if (allowed[path.extname(file.originalname).toLowerCase()] === file.mimetype) return cb(null, true);
    const error = new Error('Only PNG, JPEG, and WebP profile pictures are allowed.');
    error.status = 400;
    return cb(error);
  },
});

router.get('/profile', protect, asyncHandler(getUserProfile));
router.put('/profile', protect, asyncHandler(updateUserProfile));
router.put('/onboarding', protect, asyncHandler(updateUserOnboarding));
router.post('/profile/avatar', protect, avatarUpload.single('avatar'), asyncHandler(updateProfileImage));

export default router;
