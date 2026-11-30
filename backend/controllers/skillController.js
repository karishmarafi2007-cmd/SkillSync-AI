import mongoose from 'mongoose';
import Skill from '../models/Skill.js';
import { createId, inMemoryStore } from '../services/fallbackStore.js';
import { skillCategories } from '../services/profileOptions.js';

const useMemoryStore = () => !process.env.MONGO_URI || mongoose.connection.readyState !== 1;

const normalizeUserId = (userId) => String(userId || '').replace(/ObjectId\(|\)/g, '');
const proficiencyLevels = ['Unassessed', 'Beginner', 'Intermediate', 'Advanced'];
const validateSkill = ({ name, category, proficiency, experience }) => {
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60) {
    return 'Skill name must contain between 2 and 60 characters.';
  }
  if (!skillCategories.includes(category)) {
    return 'Choose a supported skill category.';
  }
  if (proficiency !== undefined && !proficiencyLevels.includes(proficiency)) {
    return 'Choose a supported proficiency level.';
  }
  if (experience !== undefined && (!Number.isInteger(experience) || experience < 0 || experience > 60)) {
    return 'Experience must be a whole number from 0 to 60.';
  }
  return '';
};

export const getSkills = async (req, res) => {
  const userId = normalizeUserId(req.user.id);

  if (useMemoryStore()) {
    const skills = inMemoryStore.skills.filter((skill) => normalizeUserId(skill.userId) === userId);
    return res.json(skills);
  }

  const skills = await Skill.find({ userId }).sort({ createdAt: -1 });
  return res.json(skills);
};

export const addSkill = async (req, res) => {
  const { name, category, proficiency = 'Unassessed', experience = 0 } = req.body || {};
  const validationError = validateSkill({ name, category, proficiency, experience });
  if (validationError) return res.status(400).json({ message: validationError });

  const userId = normalizeUserId(req.user.id);

  if (useMemoryStore()) {
    const duplicate = inMemoryStore.skills.some((skill) => normalizeUserId(skill.userId) === userId
      && skill.name.trim().toLocaleLowerCase() === name.trim().toLocaleLowerCase());
    if (duplicate) return res.status(409).json({ message: 'This skill is already in your profile.' });
    const skill = {
      id: createId('skill'),
      userId,
      name: name.trim(),
      category: category.trim(),
      proficiency,
      experience,
      createdAt: new Date(),
    };

    inMemoryStore.skills.push(skill);
    return res.status(201).json(skill);
  }

  const duplicate = await Skill.findOne({ userId, name: name.trim() }).collation({ locale: 'en', strength: 2 });
  if (duplicate) return res.status(409).json({ message: 'This skill is already in your profile.' });
  const savedSkill = await Skill.create({
    userId,
    name: name.trim(),
    category: category.trim(),
    proficiency,
    experience,
  });

  return res.status(201).json(savedSkill);
};

export const updateSkill = async (req, res) => {
  const { id } = req.params;
  const { name, category, proficiency, experience } = req.body || {};
  const validationError = validateSkill({
    name: name ?? 'Existing skill',
    category: category ?? 'Technical',
    proficiency,
    experience,
  });
  if (validationError) return res.status(400).json({ message: validationError });

  const userId = normalizeUserId(req.user.id);

  if (useMemoryStore()) {
    const index = inMemoryStore.skills.findIndex((skill) => String(skill.id) === String(id) && normalizeUserId(skill.userId) === userId);

    if (index === -1) {
      return res.status(404).json({ message: 'Skill not found.' });
    }

    if (name !== undefined && inMemoryStore.skills.some((skill, skillIndex) => skillIndex !== index
      && normalizeUserId(skill.userId) === userId
      && skill.name.trim().toLocaleLowerCase() === name.trim().toLocaleLowerCase())) {
      return res.status(409).json({ message: 'This skill is already in your profile.' });
    }

    inMemoryStore.skills[index] = {
      ...inMemoryStore.skills[index],
      name: name === undefined ? inMemoryStore.skills[index].name : name.trim(),
      category: category ?? inMemoryStore.skills[index].category,
      proficiency: proficiency ?? inMemoryStore.skills[index].proficiency,
      experience: experience ?? inMemoryStore.skills[index].experience,
    };

    return res.json(inMemoryStore.skills[index]);
  }

  if (name !== undefined) {
    const duplicate = await Skill.findOne({ userId, name: name.trim(), _id: { $ne: id } }).collation({ locale: 'en', strength: 2 });
    if (duplicate) return res.status(409).json({ message: 'This skill is already in your profile.' });
  }

  const update = {
    ...(name !== undefined ? { name: name.trim() } : {}),
    ...(category !== undefined ? { category } : {}),
    ...(proficiency !== undefined ? { proficiency } : {}),
    ...(experience !== undefined ? { experience } : {}),
  };
  const updatedSkill = await Skill.findOneAndUpdate(
    { _id: id, userId },
    { $set: update },
    { new: true, runValidators: true }
  );

  if (!updatedSkill) {
    return res.status(404).json({ message: 'Skill not found.' });
  }

  return res.json(updatedSkill);
};

export const deleteSkill = async (req, res) => {
  const { id } = req.params;
  const userId = normalizeUserId(req.user.id);

  if (useMemoryStore()) {
    const index = inMemoryStore.skills.findIndex((skill) => String(skill.id) === String(id) && normalizeUserId(skill.userId) === userId);

    if (index === -1) {
      return res.status(404).json({ message: 'Skill not found.' });
    }

    const [removedSkill] = inMemoryStore.skills.splice(index, 1);
    return res.json({ message: 'Skill deleted successfully.', skill: removedSkill });
  }

  const deletedSkill = await Skill.findOneAndDelete({ _id: id, userId });

  if (!deletedSkill) {
    return res.status(404).json({ message: 'Skill not found.' });
  }

  return res.json({ message: 'Skill deleted successfully.', skill: deletedSkill });
};
