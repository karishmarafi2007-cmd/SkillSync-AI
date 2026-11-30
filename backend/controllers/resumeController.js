import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';
import Resume from '../models/Resume.js';
import Skill from '../models/Skill.js';
import { createAtsAnalysis, extractResumeInsights, getResumeSkillCategory } from '../services/resumeService.js';
import { inMemoryStore } from '../services/fallbackStore.js';
import { analyzeResumeWithGemini, isGeminiConfigured } from '../services/geminiService.js';

const useMemoryStore = () => !process.env.MONGO_URI || mongoose.connection.readyState !== 1;

const normalizeUserId = (userId) => String(userId || '').replace(/ObjectId\(|\)/g, '');
const removeUploadedResume = (filePath) => {
  if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
};
const hasValidResumeSignature = (file) => {
  const contents = fs.readFileSync(file.path);
  const extension = path.extname(file.originalname).toLowerCase();
  if (extension === '.pdf') {
    return contents.toString('latin1', 0, Math.min(contents.length, 1024)).includes('%PDF-');
  }
  return extension === '.docx'
    && contents.length >= 4
    && contents.toString('binary', 0, 4) === 'PK\u0003\u0004';
};

export const uploadResume = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'Please upload a PDF or DOCX resume.' });
  }

  const targetCareer = String(req.body.targetCareer || '').trim();
  if (targetCareer.length < 2 || targetCareer.length > 100) {
    removeUploadedResume(req.file.path);
    return res.status(400).json({ message: 'Target career must contain between 2 and 100 characters.' });
  }

  if (!fs.existsSync(req.file.path)) {
    return res.status(400).json({ message: 'Uploaded file was not saved correctly.' });
  }
  if (!hasValidResumeSignature(req.file)) {
    removeUploadedResume(req.file.path);
    return res.status(400).json({ message: 'The file content does not match a valid PDF or DOCX resume.' });
  }

  let text = '';
  try {
    if (path.extname(req.file.originalname).toLowerCase() === '.pdf') {
      const parser = new PDFParse({ data: fs.readFileSync(req.file.path) });
      try {
        const parsed = await parser.getText();
        text = parsed.text || '';
      } finally {
        await parser.destroy();
      }
    } else {
      const parsed = await mammoth.extractRawText({ path: req.file.path });
      text = parsed.value || '';
    }
  } catch (error) {
    console.error('Resume text extraction failed:', error.message);
    removeUploadedResume(req.file.path);
    return res.status(422).json({ message: 'We could not read this file. Check that the selected file is a valid, text-based PDF or DOCX.' });
  }
  if (!text.trim()) {
    removeUploadedResume(req.file.path);
    return res.status(422).json({ message: 'No readable text was found in the resume. Please upload a text-based PDF or DOCX file.' });
  }
  const insights = extractResumeInsights(text);
  const atsAnalysis = createAtsAnalysis(text, insights, targetCareer);
  let aiProviderWarning = '';
  if (isGeminiConfigured()) {
    try {
      const aiReview = await analyzeResumeWithGemini({ text, targetCareer, extractedSkills: insights.extractedSkills });
      if (aiReview && Array.isArray(aiReview.suggestions)) {
        atsAnalysis.suggestions = [...new Set([...aiReview.suggestions, ...atsAnalysis.suggestions])].slice(0, 8);
        atsAnalysis.aiSummary = typeof aiReview.summary === 'string' ? aiReview.summary.slice(0, 1500) : '';
        atsAnalysis.analysisProvider = 'gemini-plus-rules';
      }
    } catch (error) {
      console.error('Gemini resume review failed:', error.message);
      aiProviderWarning = 'AI review could not be completed; ATS results use transparent role-keyword checks.';
    }
  }
  const userId = normalizeUserId(req.user.id);
  const resumeData = {
    userId,
    fileName: req.file.originalname,
    extractedText: text,
    extractedSkills: insights.extractedSkills,
    education: insights.education,
    experience: insights.experience,
    targetCareer,
    atsScore: atsAnalysis.atsScore,
    missingSkills: atsAnalysis.missingSkills,
    suggestions: atsAnalysis.suggestions,
    analysisProvider: atsAnalysis.analysisProvider,
  };

  if (useMemoryStore()) {
    insights.extractedSkills.forEach((name) => {
      const exists = inMemoryStore.skills.some((skill) =>
        normalizeUserId(skill.userId) === userId && skill.name.toLowerCase() === name.toLowerCase()
      );
      if (!exists) {
        inMemoryStore.skills.push({
          id: `${Date.now()}-${name}`,
          userId,
          name,
          category: getResumeSkillCategory(name),
          proficiency: 'Beginner',
          experience: 0,
          createdAt: new Date(),
        });
      }
    });
    const resumeRecord = {
      id: Date.now(),
      ...resumeData,
      uploadedAt: new Date(),
    };

    inMemoryStore.resumes.push(resumeRecord);

    return res.status(201).json({
      message: 'Resume uploaded and processed successfully.',
      resume: serializeResume(resumeRecord),
      aiProviderWarning,
    });
  }

  await Promise.all(insights.extractedSkills.map(async (name) => {
    await Skill.updateOne(
      { userId, name },
      { $setOnInsert: { userId, name, category: getResumeSkillCategory(name), proficiency: 'Beginner', experience: 0 } },
      { upsert: true }
    );
  }));
  const resume = await Resume.create(resumeData);

  return res.status(201).json({
    message: 'Resume uploaded and processed successfully.',
    resume: serializeResume(resume),
    aiProviderWarning,
  });
};

const serializeResume = (resume) => ({
  id: resume.id || resume._id,
  fileName: resume.fileName,
  extractedSkills: resume.extractedSkills,
  education: resume.education,
  experience: resume.experience,
  targetCareer: resume.targetCareer,
  atsScore: resume.atsScore,
  missingSkills: resume.missingSkills,
  suggestions: resume.suggestions,
  analysisProvider: resume.analysisProvider,
  uploadedAt: resume.uploadedAt,
});

export const getResumes = async (req, res) => {
  const userId = normalizeUserId(req.user.id);

  if (useMemoryStore()) {
    return res.json(inMemoryStore.resumes
      .filter((resume) => normalizeUserId(resume.userId) === userId)
      .map(serializeResume));
  }

  const resumes = await Resume.find({ userId }).sort({ uploadedAt: -1 });
  return res.json(resumes.map(serializeResume));
};
