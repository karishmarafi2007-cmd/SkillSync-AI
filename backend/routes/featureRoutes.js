import express from 'express';
import {
  careerChat,
  evaluateInterview,
  getCertificates,
  generateAIFlashcards,
  getAssessmentCategories,
  getAIStatus,
  getAssessmentHistory,
  getInterviewHistory,
  getInterviewQuestions,
  generateAssessmentQuiz,
  getJobRecommendations,
  getDailyStudyPlan,
  getLearningRoadmap,
  getPortfolio,
  getPublicPortfolio,
  getSavedRecommendations,
  getTechnicalQuestions,
  issueCertificate,
  generatePortfolioDescription,
  saveCareerRecommendation,
  submitTechnicalTest,
  updateDailyStudyTask,
  updateLearningProgress,
  updatePortfolio,
  verifyCertificate,
} from '../controllers/featureController.js';
import asyncHandler from '../middleware/asyncHandler.js';
import protect from '../middleware/auth.js';

const router = express.Router();

router.get('/portfolio/public/:slug', asyncHandler(getPublicPortfolio));
router.get('/certificates/verify/:credentialId', asyncHandler(verifyCertificate));
router.use(protect);
router.get('/assessment/questions', asyncHandler(getTechnicalQuestions));
router.get('/assessment/categories', asyncHandler(getAssessmentCategories));
router.post('/assessment/generate', asyncHandler(generateAssessmentQuiz));
router.post('/assessment/submit', asyncHandler(submitTechnicalTest));
router.get('/assessment/history', asyncHandler(getAssessmentHistory));
router.get('/certificates', asyncHandler(getCertificates));
router.post('/certificates', asyncHandler(issueCertificate));
router.get('/jobs', asyncHandler(getJobRecommendations));
router.get('/careers/saved', asyncHandler(getSavedRecommendations));
router.post('/careers/saved', asyncHandler(saveCareerRecommendation));
router.get('/learning/roadmap', asyncHandler(getLearningRoadmap));
router.put('/learning/progress', asyncHandler(updateLearningProgress));
router.get('/study-plan', asyncHandler(getDailyStudyPlan));
router.put('/study-plan', asyncHandler(updateDailyStudyTask));
router.get('/interview/questions', asyncHandler(getInterviewQuestions));
router.post('/interview/evaluate', asyncHandler(evaluateInterview));
router.get('/interview/history', asyncHandler(getInterviewHistory));
router.get('/ai/status', getAIStatus);
router.post('/ai/chat', asyncHandler(careerChat));
router.post('/ai/flashcards', asyncHandler(generateAIFlashcards));
router.get('/portfolio', asyncHandler(getPortfolio));
router.put('/portfolio', asyncHandler(updatePortfolio));
router.post('/portfolio/generate', asyncHandler(generatePortfolioDescription));

export default router;
