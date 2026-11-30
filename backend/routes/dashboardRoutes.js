import express from 'express';
import { getDashboardStats } from '../controllers/dashboardController.js';
import asyncHandler from '../middleware/asyncHandler.js';
import protect from '../middleware/auth.js';

const router = express.Router();

router.get('/overview', protect, asyncHandler(getDashboardStats));

export default router;
