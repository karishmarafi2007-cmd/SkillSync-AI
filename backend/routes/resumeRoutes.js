import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { randomUUID } from 'crypto';
import { getResumes, uploadResume } from '../controllers/resumeController.js';
import asyncHandler from '../middleware/asyncHandler.js';
import protect from '../middleware/auth.js';

const resumeDirectory = path.join(process.cwd(), 'uploads', 'resumes');
fs.mkdirSync(resumeDirectory, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, resumeDirectory),
  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname);
    cb(null, `${randomUUID()}${extension.toLowerCase()}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const allowed = extension === '.pdf'
      ? file.mimetype === 'application/pdf' || file.mimetype === 'application/octet-stream'
      : extension === '.docx'
        && ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/octet-stream'].includes(file.mimetype);
    if (allowed) {
      cb(null, true);
    } else {
      const error = new Error('Only PDF and DOCX resumes are allowed.');
      error.status = 400;
      cb(error);
    }
  },
});

const router = express.Router();

router.get('/', protect, asyncHandler(getResumes));
router.post('/upload', protect, upload.single('resume'), asyncHandler(uploadResume));

export default router;
