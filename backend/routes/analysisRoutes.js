import express from 'express';
import { analyzeSkills, generateRecommendations, getLearningRecommendations } from '../controllers/analysisController.js';
import asyncHandler from '../middleware/asyncHandler.js';
import protect from '../middleware/auth.js';

const router = express.Router();

router.post('/skills', protect, asyncHandler(analyzeSkills));
router.get('/skills', protect, asyncHandler(generateRecommendations));
router.post('/learning', protect, asyncHandler(getLearningRecommendations));

export default router;
