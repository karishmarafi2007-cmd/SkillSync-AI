import express from 'express';
import { addSkill, deleteSkill, getSkills, updateSkill } from '../controllers/skillController.js';
import asyncHandler from '../middleware/asyncHandler.js';
import protect from '../middleware/auth.js';

const router = express.Router();

router.get('/', protect, asyncHandler(getSkills));
router.post('/', protect, asyncHandler(addSkill));
router.put('/:id', protect, asyncHandler(updateSkill));
router.delete('/:id', protect, asyncHandler(deleteSkill));

export default router;
