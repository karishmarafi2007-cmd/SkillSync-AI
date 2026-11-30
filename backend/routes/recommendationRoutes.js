import express from 'express';
import { generateRecommendations, getLearningRecommendations } from '../controllers/analysisController.js';
import asyncHandler from '../middleware/asyncHandler.js';
import protect from '../middleware/auth.js';

const router = express.Router();

router.get('/career', protect, asyncHandler(generateRecommendations));
router.post('/career', protect, asyncHandler(generateRecommendations));
router.get('/learning', protect, asyncHandler(getLearningRecommendations));

export default router;
