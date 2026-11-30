import mongoose from 'mongoose';
import Assessment from '../models/Assessment.js';
import Skill from '../models/Skill.js';
import User from '../models/User.js';
import { inMemoryStore } from '../services/fallbackStore.js';
import { analyzeSkillsWithGemini } from '../services/geminiService.js';
import { careerCatalog, findCareer } from '../services/careerCatalog.js';

const useMemoryStore = () => !process.env.MONGO_URI || mongoose.connection.readyState !== 1;
const normalizeUserId = (userId) => String(userId || '').replace(/ObjectId\(|\)/g, '');

const normalizeSkillName = (skill) => String(skill || '').toLowerCase().replace(/[^a-z0-9]/g, '');

const getDefaultAnalysis = (skills, selectedCareer, interests) => {
  const skillRecords = skills.map((skill) => (typeof skill === 'string'
    ? { name: skill, proficiency: 'Unassessed' }
    : skill));
  const skillSet = skillRecords.map((skill) => skill.name);
  const strongSkills = skillRecords
    .filter((skill) => ['Intermediate', 'Advanced'].includes(skill.proficiency))
    .map((skill) => skill.name);
  const weakSkills = skillRecords
    .filter((skill) => skill.proficiency === 'Beginner')
    .map((skill) => skill.name);
  const unassessedSkills = skillRecords
    .filter((skill) => !skill.proficiency || skill.proficiency === 'Unassessed')
    .map((skill) => skill.name);
  const careerSkillList = findCareer(selectedCareer)?.requiredSkills || [];
  const existingSkillSet = new Set(skillSet.map(normalizeSkillName));
  const missingSkills = careerSkillList.filter((skill) => !existingSkillSet.has(normalizeSkillName(skill)));
  const matchPercentage = careerSkillList.length
    ? Math.round(((careerSkillList.length - missingSkills.length) / careerSkillList.length) * 100)
    : null;

  return {
    strongSkills,
    weakSkills,
    unassessedSkills,
    missingSkills,
    skillImprovementAreas: [...weakSkills, ...missingSkills].slice(0, 5),
    mappedSkillCoverage: matchPercentage,
    careerReadiness: matchPercentage === null
      ? 'Not rated — this career has no configured skill map.'
      : `${matchPercentage}% mapped skill coverage`,
    careerMatches: [{
      career: selectedCareer,
      matchPercentage,
      reason: careerSkillList.length
        ? `${careerSkillList.length - missingSkills.length} of ${careerSkillList.length} mapped role skills match. Interests considered: ${interests.length}.`
        : 'No role-specific skill requirements are configured, so a compatibility score is not available.',
    }],
  };
};

export const analyzeSkills = async (req, res) => {
  const { selectedCareer } = req.body || {};
  if (typeof selectedCareer !== 'string' || selectedCareer.trim().length < 2 || selectedCareer.trim().length > 100) {
    return res.status(400).json({ message: 'Provide a target career between 2 and 100 characters.' });
  }
  const userId = normalizeUserId(req.user.id);
  let profile;
  let skillRecords;
  if (useMemoryStore()) {
    profile = inMemoryStore.users.find((user) => normalizeUserId(user.id) === userId) || {};
    skillRecords = inMemoryStore.skills
      .filter((skill) => normalizeUserId(skill.userId) === userId)
      .map(({ name, proficiency }) => ({ name, proficiency }));
  } else {
    [profile, skillRecords] = await Promise.all([
      User.findById(userId).select('interests'),
      Skill.find({ userId }).select('name proficiency'),
    ]);
  }
  const interests = profile?.interests || [];
  const ruleAnalysis = getDefaultAnalysis(skillRecords, selectedCareer.trim(), interests);
  const geminiAnalysis = await analyzeSkillsWithGemini({
    skills: skillRecords.map(({ name, proficiency }) => ({ name, proficiency: proficiency || 'Unassessed' })),
    selectedCareer: selectedCareer.trim(),
    interests,
  });
  const aiRecommendations = [...new Set((Array.isArray(geminiAnalysis?.recommendations)
    ? geminiAnalysis.recommendations
    : [])
    .filter((item) => typeof item === 'string' && item.trim())
    .map((item) => item.trim().slice(0, 300)))].slice(0, 5);
  const analysis = {
    ...ruleAnalysis,
    aiRecommendations,
    analysisProvider: aiRecommendations.length ? 'gemini-plus-rules' : 'rules',
  };
  const finalPayload = {
    userId,
    selectedCareer: selectedCareer.trim(),
    existingSkills: skillRecords.map((skill) => skill.name),
    missingSkills: ruleAnalysis.missingSkills,
    matchScore: ruleAnalysis.mappedSkillCoverage,
    assessmentType: 'profile',
    assessedAt: new Date(),
  };

  if (useMemoryStore()) {
    inMemoryStore.assessments.push({ id: Date.now(), ...finalPayload, assessedAt: new Date() });
    return res.json({ analysis, assessment: finalPayload });
  }

  const assessment = await Assessment.create(finalPayload);
  return res.json({ analysis, assessment });
};

export const generateRecommendations = async (req, res) => {
  const providedSkills = req.body?.skills;
  if (providedSkills !== undefined && (!Array.isArray(providedSkills) || providedSkills.length > 100 || providedSkills.some((skill) =>
    typeof skill !== 'string' && (!skill || typeof skill.name !== 'string')
  ))) {
    return res.status(400).json({ message: 'Provide up to 100 valid skill names.' });
  }
  let skillSet = (providedSkills || []).map((skill) => (typeof skill === 'string' ? skill : skill.name));
  const userId = normalizeUserId(req.user.id);

  if (!skillSet.length) {
    if (useMemoryStore()) {
      skillSet = inMemoryStore.skills
        .filter((skill) => normalizeUserId(skill.userId) === userId)
        .map((skill) => skill.name);
      if (!skillSet.length) {
        const latest = inMemoryStore.assessments
          .filter((item) => normalizeUserId(item.userId) === userId)
          .sort((a, b) => new Date(b.assessedAt) - new Date(a.assessedAt))[0];
        skillSet = latest?.existingSkills || [];
      }
    } else {
      const [skills, assessment] = await Promise.all([
        Skill.find({ userId }),
        Assessment.findOne({ userId }).sort({ assessedAt: -1 }),
      ]);
      skillSet = skills.map((skill) => skill.name);
      if (!skillSet.length) skillSet = assessment?.existingSkills || [];
    }
  }

  const profile = useMemoryStore()
    ? inMemoryStore.users.find((user) => normalizeUserId(user.id) === userId) || {}
    : (await User.findById(userId).select('interests careerDomains careerGoals desiredSkills preferredCareer educationBackground currentCourse'))?.toObject() || {};
  const interests = profile.interests || [];
  const careerDomains = profile.careerDomains || [];
  const profileGoals = profile.careerGoals || [];
  const educationText = `${profile.educationBackground || ''} ${profile.currentCourse || ''}`.toLowerCase();
  const desiredSkillSet = new Set((profile.desiredSkills || []).map((skill) => skill.trim().toLowerCase()));
  const currentSkillSet = new Set(skillSet.map((skill) => skill.trim().toLowerCase()));
  const preferredCareerTitle = findCareer(profile.preferredCareer)?.title;
  const recommendations = careerCatalog.map((careerProfile) => {
    const { title: career, domain, requiredSkills, description } = careerProfile;
    const matchingSkills = requiredSkills.filter((skill) => currentSkillSet.has(skill.toLowerCase()));
    const missingSkills = requiredSkills.filter((skill) => !currentSkillSet.has(skill.toLowerCase()));
    const desiredMatches = requiredSkills.filter((skill) => desiredSkillSet.has(skill.toLowerCase()));
    const careerTerms = new Set([career, domain, ...requiredSkills].flatMap((term) =>
      term.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length >= 4)
    ));
    const profileInterestTerms = [...interests, ...profileGoals]
      .flatMap((term) => term.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length >= 4));
    const alignedInterestTerms = new Set(profileInterestTerms.filter((term) => careerTerms.has(term)));
    const educationMatches = (careerProfile.educationKeywords || []).some((keyword) => educationText.includes(keyword.toLowerCase()));
    const skillScore = Math.round((matchingSkills.length / Math.max(requiredSkills.length, 1)) * 50);
    const domainScore = careerDomains.includes(domain) ? 15 : 0;
    const interestScore = Math.min(10, alignedInterestTerms.size * 2);
    const preferredCareerMatch = preferredCareerTitle === career;
    const goalScore = preferredCareerMatch ? 10 : 0;
    const desiredSkillScore = Math.round((desiredMatches.length / Math.max(requiredSkills.length, 1)) * 10);
    const educationScore = educationMatches ? 5 : 0;
    const matchScore = skillScore + domainScore + interestScore + goalScore + desiredSkillScore + educationScore;

    return {
      recommendedCareer: career === 'AI/ML Engineer' && profile.preferredCareer === 'AI Engineer'
        ? 'AI Engineer'
        : career === 'UX/UI Designer' && profile.preferredCareer === 'UI/UX Designer'
          ? 'UI/UX Designer'
          : career,
      description,
      domain,
      requiredSkills,
      matchingSkills,
      missingSkills,
      qualifications: careerProfile.qualifications,
      licensingRequirements: careerProfile.licensingRequirements,
      learningSuggestions: [...desiredMatches, ...missingSkills.filter((skill) => !desiredMatches.includes(skill))].slice(0, 3),
      matchScore,
      matchBreakdown: {
        skillCoverage: skillScore,
        domainAlignment: domainScore,
        interestsAndGoals: interestScore,
        preferredCareer: goalScore,
        desiredSkills: desiredSkillScore,
        educationContext: educationScore,
      },
    };
  }).filter((career) => career.matchScore > 0)
    .sort((a, b) => b.matchScore - a.matchScore || a.recommendedCareer.localeCompare(b.recommendedCareer));

  return res.json({ recommendations: recommendations.slice(0, 7) });
};

export const getLearningRecommendations = async (req, res) => {
  const { selectedCareer: requestedCareer } = req.body || {};
  if (requestedCareer && !findCareer(requestedCareer)) {
    return res.status(400).json({ message: 'Choose a supported career path.' });
  }
  const profile = useMemoryStore()
    ? inMemoryStore.users.find((user) => normalizeUserId(user.id) === normalizeUserId(req.user.id)) || {}
    : (await User.findById(normalizeUserId(req.user.id)).select('preferredCareer desiredSkills'))?.toObject() || {};
  const careerProfile = findCareer(requestedCareer || profile.preferredCareer);
  if (!careerProfile) {
    return res.status(400).json({ message: 'Choose a supported career path or save a preferred career first.' });
  }
  const selectedCareer = careerProfile.title;
  let skillSet = [];
  const userId = normalizeUserId(req.user.id);
  if (!skillSet.length) {
    if (useMemoryStore()) {
      skillSet = inMemoryStore.skills
        .filter((skill) => normalizeUserId(skill.userId) === userId)
        .map((skill) => skill.name);
    } else {
      const [skills, assessment] = await Promise.all([
        Skill.find({ userId }),
        Assessment.findOne({ userId }).sort({ assessedAt: -1 }),
      ]);
      skillSet = skills.map((skill) => skill.name);
      if (!skillSet.length) skillSet = assessment?.existingSkills || [];
    }
  }
  const required = careerProfile.requiredSkills;
  const currentSkillSet = new Set(skillSet.map((skill) => skill.toLowerCase()));
  const missing = [...new Set([
    ...required.filter((skill) => !currentSkillSet.has(skill.toLowerCase())),
    ...(profile.desiredSkills || []).filter((skill) => !currentSkillSet.has(skill.toLowerCase())),
  ])];

  const courses = [
    {
      skill: 'React.js',
      courseName: 'React for Frontend Development',
      description: 'Learn component-driven UI development and state management patterns.',
      resourceUrl: 'https://react.dev/',
      priority: 'High',
    },
    {
      skill: 'Node.js',
      courseName: 'Node.js Backend Development',
      description: 'Build scalable APIs and server-side applications with Express.',
      resourceUrl: 'https://nodejs.org/en/learn/',
      priority: 'High',
    },
    {
      skill: 'Python',
      courseName: 'Python for Data and Automation',
      description: 'Use Python for scripting, automation, and analytical workflows.',
      resourceUrl: 'https://www.python.org/',
      priority: 'High',
    },
    {
      skill: 'Git',
      courseName: 'Git Fundamentals',
      description: 'Understand version control workflows and collaboration best practices.',
      resourceUrl: 'https://git-scm.com/doc',
      priority: 'Medium',
    },
  ];

  const suggestions = courses.filter((course) => missing.some((skill) => skill.toLowerCase() === course.skill.toLowerCase())).slice(0, 4);

  return res.json({
    selectedCareer,
    missingSkills: missing,
    learningPath: suggestions,
  });
};
