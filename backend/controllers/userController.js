import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import User from '../models/User.js';
import Skill from '../models/Skill.js';
import { createId, inMemoryStore } from '../services/fallbackStore.js';
import {
  careerDomains as careerDomainOptions,
  careerStages,
  learningPreferences as learningPreferenceOptions,
  skillCategories,
} from '../services/profileOptions.js';

const useMemoryStore = () => !process.env.MONGO_URI || mongoose.connection.readyState !== 1;
const normalizeUserId = (userId) => String(userId || '').replace(/ObjectId\(|\)/g, '');
const supportedExperienceLevels = ['Beginner', 'Intermediate', 'Advanced'];
const supportedLearningTimes = ['30 minutes', '1 hour', '2 hours', '3+ hours'];
const normalizeSkillName = (name) => String(name || '').trim().toLowerCase();
const validStringList = (value, { min = 0, max = 20, maxLength = 100 } = {}) => (
  Array.isArray(value)
    && value.length >= min
    && value.length <= max
    && value.every((item) => typeof item === 'string' && item.trim().length > 0 && item.trim().length <= maxLength)
);
const removeUploadedFile = (filePath) => {
  if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
};
const hasValidProfileImageSignature = (file) => {
  const contents = fs.readFileSync(file.path);
  const extension = path.extname(file.originalname).toLowerCase();
  if (extension === '.png') {
    return contents.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (extension === '.jpg' || extension === '.jpeg') {
    return contents.length >= 3 && contents[0] === 255 && contents[1] === 216 && contents[2] === 255;
  }
  return extension === '.webp'
    && contents.length >= 12
    && contents.toString('ascii', 0, 4) === 'RIFF'
    && contents.toString('ascii', 8, 12) === 'WEBP';
};

export const getUserProfile = async (req, res) => {
  const userId = normalizeUserId(req.user.id);

  if (useMemoryStore()) {
    const user = inMemoryStore.users.find((storedUser) => normalizeUserId(storedUser.id) === userId);

    if (!user) {
      return res.status(404).json({ message: 'User profile not found.' });
    }

    return res.json({ ...user, password: undefined });
  }

  const user = await User.findById(userId).select('-password');

  if (!user) {
    return res.status(404).json({ message: 'User profile not found.' });
  }

  return res.json(user);
};

export const updateUserProfile = async (req, res) => {
  const { name, education, interests } = req.body || {};
  const userId = normalizeUserId(req.user.id);
  if (name !== undefined && (typeof name !== 'string' || !name.trim() || name.trim().length > 80)) {
    return res.status(400).json({ message: 'Name must contain 1 to 80 characters.' });
  }
  if (education !== undefined && (typeof education !== 'string' || education.length > 160)) {
    return res.status(400).json({ message: 'Education must be 160 characters or fewer.' });
  }
  if (interests !== undefined && !validStringList(interests, { max: 30, maxLength: 80 })) {
    return res.status(400).json({ message: 'Provide up to 30 interests, each 80 characters or fewer.' });
  }

  if (useMemoryStore()) {
    const userIndex = inMemoryStore.users.findIndex((storedUser) => normalizeUserId(storedUser.id) === userId);

    if (userIndex === -1) {
      return res.status(404).json({ message: 'User not found.' });
    }

    inMemoryStore.users[userIndex] = {
      ...inMemoryStore.users[userIndex],
      name: name === undefined ? inMemoryStore.users[userIndex].name : name.trim(),
      education: education ?? inMemoryStore.users[userIndex].education,
      interests: interests || inMemoryStore.users[userIndex].interests,
    };

    return res.json({ ...inMemoryStore.users[userIndex], password: undefined });
  }

  const user = await User.findByIdAndUpdate(
    userId,
    {
      ...(name !== undefined ? { name: name.trim() } : {}),
      ...(education !== undefined ? { education } : {}),
      ...(interests !== undefined ? { interests } : {}),
    },
    { new: true }
  ).select('-password');

  if (!user) {
    return res.status(404).json({ message: 'User not found.' });
  }

  return res.json(user);
};

export const updateUserOnboarding = async (req, res) => {
  const {
    educationBackground = '',
    currentCourse = '',
    careerStage = '',
    careerDomains = [],
    interests,
    experienceLevel,
    skills,
    skillCategories: submittedSkillCategories = {},
    skillProficiencies: submittedSkillProficiencies = {},
    desiredSkills,
    preferredCareer,
    dailyLearningTime,
    learningPreferences,
  } = req.body || {};
  const careerGoals = req.body?.careerGoals ?? [preferredCareer];

  if (typeof educationBackground !== 'string' || educationBackground.trim().length > 120
    || typeof currentCourse !== 'string' || currentCourse.trim().length > 160) {
    return res.status(400).json({ message: 'Education background must be 120 characters or fewer and course or qualification must be 160 characters or fewer.' });
  }
  if (!careerStages.includes(careerStage)) {
    return res.status(400).json({ message: 'Choose a supported career stage.' });
  }
  if (!Array.isArray(careerDomains) || careerDomains.length < 1 || careerDomains.length > careerDomainOptions.length
    || careerDomains.some((domain) => !careerDomainOptions.includes(domain))) {
    return res.status(400).json({ message: 'Choose from the supported career domains.' });
  }
  if (!validStringList(interests, { min: 1, max: 30, maxLength: 80 })) {
    return res.status(400).json({ message: 'Add at least one interest, up to 30 interests with 80 characters each.' });
  }
  if (!supportedExperienceLevels.includes(experienceLevel)) {
    return res.status(400).json({ message: 'Choose a supported experience level.' });
  }
  if (typeof preferredCareer !== 'string' || preferredCareer.trim().length < 2 || preferredCareer.trim().length > 100) {
    return res.status(400).json({ message: 'Preferred career must contain between 2 and 100 characters.' });
  }
  if (!validStringList(careerGoals, { min: 1, max: 20, maxLength: 100 })) {
    return res.status(400).json({ message: 'Add at least one career goal, up to 20 goals with 100 characters each.' });
  }
  if (!supportedLearningTimes.includes(dailyLearningTime)) {
    return res.status(400).json({ message: 'Choose a supported daily learning time.' });
  }
  if (!Array.isArray(learningPreferences) || learningPreferences.length < 1
    || learningPreferences.length > learningPreferenceOptions.length
    || learningPreferences.some((preference) => !learningPreferenceOptions.includes(preference))) {
    return res.status(400).json({ message: 'Choose at least one supported learning preference.' });
  }
  if (!Array.isArray(skills) || skills.length > 60
    || skills.some((skill) => typeof skill !== 'string' || skill.trim().length < 2 || skill.trim().length > 50)) {
    return res.status(400).json({ message: 'Provide up to 60 skills, each 2 to 50 characters long.' });
  }
  if (!Array.isArray(desiredSkills) || desiredSkills.length > 60
    || desiredSkills.some((skill) => typeof skill !== 'string' || skill.trim().length < 2 || skill.trim().length > 50)) {
    return res.status(400).json({ message: 'Provide up to 60 learning goals, each 2 to 50 characters long.' });
  }
  if (!submittedSkillCategories || typeof submittedSkillCategories !== 'object' || Array.isArray(submittedSkillCategories)
    || Object.values(submittedSkillCategories).some((category) => !skillCategories.includes(category))) {
    return res.status(400).json({ message: 'Choose a supported category for each skill.' });
  }
  const supportedProficiencies = ['Unassessed', ...supportedExperienceLevels];
  if (!submittedSkillProficiencies || typeof submittedSkillProficiencies !== 'object' || Array.isArray(submittedSkillProficiencies)
    || Object.values(submittedSkillProficiencies).some((proficiency) => !supportedProficiencies.includes(proficiency))) {
    return res.status(400).json({ message: 'Choose a supported proficiency for each skill.' });
  }

  const uniqueSkills = [...new Map(skills.map((skill) => [normalizeSkillName(skill), skill.trim()])).values()];
  const uniqueDesiredSkills = [...new Map(desiredSkills.map((skill) => [normalizeSkillName(skill), skill.trim()])).values()];
  const uniqueInterests = [...new Set(interests)];
  const uniqueCareerDomains = [...new Set(careerDomains)];
  const uniqueCareerGoals = [...new Set(careerGoals.map((goal) => goal.trim()))];
  const uniqueLearningPreferences = [...new Set(learningPreferences)];
  const skillCategoryMap = new Map(Object.entries(submittedSkillCategories).map(([name, category]) => [normalizeSkillName(name), category]));
  const skillProficiencyMap = new Map(Object.entries(submittedSkillProficiencies).map(([name, proficiency]) => [normalizeSkillName(name), proficiency]));
  const userId = normalizeUserId(req.user.id);
  const profileUpdates = {
    educationBackground: educationBackground.trim(),
    currentCourse: currentCourse.trim(),
    careerStage,
    careerDomains: uniqueCareerDomains,
    interests: uniqueInterests,
    experienceLevel,
    desiredSkills: uniqueDesiredSkills,
    preferredCareer: preferredCareer.trim(),
    careerGoals: uniqueCareerGoals,
    dailyLearningTime,
    learningPreferences: uniqueLearningPreferences,
    onboardingCompleted: true,
  };

  if (useMemoryStore()) {
    const user = inMemoryStore.users.find((item) => normalizeUserId(item.id) === userId);
    if (!user) return res.status(404).json({ message: 'User profile not found.' });
    Object.assign(user, profileUpdates, { updatedAt: new Date() });
    if (currentCourse.trim() || educationBackground.trim()) {
      user.education = currentCourse.trim() || educationBackground.trim();
    }

    const currentSkills = inMemoryStore.skills.filter((item) => normalizeUserId(item.userId) === userId);
    const byName = new Map(currentSkills.map((item) => [normalizeSkillName(item.name), item]));
    const savedSkills = uniqueSkills.map((name) => {
      const existing = byName.get(normalizeSkillName(name));
      const category = skillCategoryMap.get(normalizeSkillName(name)) || existing?.category || 'Domain-specific';
      const proficiency = skillProficiencyMap.get(normalizeSkillName(name)) || existing?.proficiency || 'Unassessed';
      return existing
        ? { ...existing, category, proficiency, updatedAt: new Date() }
        : {
          id: createId('skill'),
          userId,
          name,
          category,
          proficiency,
          experience: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
    });
    inMemoryStore.skills = [
      ...inMemoryStore.skills.filter((item) => normalizeUserId(item.userId) !== userId),
      ...savedSkills,
    ];

    return res.json({
      user: { ...user, password: undefined },
      skills: savedSkills,
    });
  }

  const educationUpdate = currentCourse.trim() || educationBackground.trim();
  const user = await User.findByIdAndUpdate(
    userId,
    { ...profileUpdates, ...(educationUpdate ? { education: educationUpdate } : {}) },
    { new: true, runValidators: true }
  ).select('-password');
  if (!user) return res.status(404).json({ message: 'User profile not found.' });

  const existingSkills = await Skill.find({ userId }).select('_id name category proficiency').lean();
  const existingByName = new Map(existingSkills.map((item) => [normalizeSkillName(item.name), item]));
  const keepIds = [];
  const newSkills = [];
  const skillUpdates = [];
  uniqueSkills.forEach((name) => {
    const existing = existingByName.get(normalizeSkillName(name));
    if (existing) {
      keepIds.push(existing._id);
      const category = skillCategoryMap.get(normalizeSkillName(name));
      const proficiency = skillProficiencyMap.get(normalizeSkillName(name));
      const update = {
        ...(category && category !== existing.category ? { category } : {}),
        ...(proficiency && proficiency !== existing.proficiency ? { proficiency } : {}),
      };
      if (Object.keys(update).length) skillUpdates.push(Skill.updateOne({ _id: existing._id, userId }, { $set: update }));
    }
    else {
      newSkills.push({
        userId,
        name,
        category: skillCategoryMap.get(normalizeSkillName(name)) || 'Domain-specific',
        proficiency: skillProficiencyMap.get(normalizeSkillName(name)) || 'Unassessed',
        experience: 0,
      });
    }
  });
  const insertedSkills = newSkills.length ? await Skill.insertMany(newSkills) : [];
  if (skillUpdates.length) await Promise.all(skillUpdates);
  const retainedIds = [...keepIds, ...insertedSkills.map((item) => item._id)];
  await Skill.deleteMany({
    userId,
    ...(retainedIds.length ? { _id: { $nin: retainedIds } } : {}),
  });
  const savedSkills = await Skill.find({ userId }).sort({ createdAt: -1 });

  return res.json({ user, skills: savedSkills });
};

export const updateProfileImage = async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Choose a PNG, JPEG, or WebP profile picture.' });
  if (!hasValidProfileImageSignature(req.file)) {
    removeUploadedFile(req.file.path);
    return res.status(400).json({ message: 'The uploaded file does not match a valid PNG, JPEG, or WebP image.' });
  }
  const userId = normalizeUserId(req.user.id);
  let user;
  let previousImage = '';
  if (useMemoryStore()) {
    user = inMemoryStore.users.find((item) => normalizeUserId(item.id) === userId);
    if (user) {
      previousImage = user.profileImage || '';
      user.profileImage = `/uploads/profiles/${req.file.filename}`;
    }
  } else {
    const existingUser = await User.findById(userId).select('profileImage');
    if (!existingUser) {
      removeUploadedFile(req.file.path);
      return res.status(404).json({ message: 'User profile not found.' });
    }
    previousImage = existingUser.profileImage || '';
    try {
      user = await User.findByIdAndUpdate(
        userId,
        { profileImage: `/uploads/profiles/${req.file.filename}` },
        { new: true }
      ).select('-password');
    } catch (error) {
      removeUploadedFile(req.file.path);
      throw error;
    }
  }
  if (!user) {
    removeUploadedFile(req.file.path);
    return res.status(404).json({ message: 'User profile not found.' });
  }
  const profile = useMemoryStore() ? { ...user, password: undefined } : user;
  if (previousImage.startsWith('/uploads/profiles/')) {
    const profileDirectory = path.resolve(process.cwd(), 'uploads', 'profiles');
    const previousFile = path.join(profileDirectory, path.basename(previousImage));
    if (path.dirname(previousFile) === profileDirectory && previousFile !== req.file.path) {
      removeUploadedFile(previousFile);
    }
  }
  return res.json({ profile });
};
