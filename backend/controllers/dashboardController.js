import mongoose from 'mongoose';
import Skill from '../models/Skill.js';
import Assessment from '../models/Assessment.js';
import Resume from '../models/Resume.js';
import Recommendation from '../models/Recommendation.js';
import LearningProgress from '../models/LearningProgress.js';
import User from '../models/User.js';
import { careerCatalog, findCareer } from '../services/careerCatalog.js';
import { inMemoryStore } from '../services/fallbackStore.js';

const useMemoryStore = () => !process.env.MONGO_URI || mongoose.connection.readyState !== 1;
const normalizeUserId = (userId) => String(userId || '').replace(/ObjectId\(|\)/g, '');
const normalizeSkill = (skill) => {
  const normalized = String(skill || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return normalized === 'react' ? 'reactjs' : normalized;
};
const proficiencyScore = { beginner: 35, intermediate: 68, advanced: 95 };
const readinessWeights = { skillScore: 0.4, assessmentScore: 0.3, resumeScore: 0.3 };
const dateOrNull = (value) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
};
const dayKey = (value) => dateOrNull(value)?.toISOString().slice(0, 10) || '';
const daysBetween = (left, right) => Math.floor((left - right) / 86400000);
const toDateOnly = (date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

const buildLearningActivity = (learning, now) => {
  const completed = learning
    .filter((item) => item.completed && dateOrNull(item.completedAt))
    .map((item) => ({
      id: item.id || item._id || `${item.skill}-${item.completedAt}`,
      skill: item.skill,
      level: item.level,
      career: item.career,
      completedAt: dateOrNull(item.completedAt),
    }));
  const today = toDateOnly(now);
  const completedByDay = new Map();

  completed.forEach((item) => {
    const key = dayKey(item.completedAt);
    completedByDay.set(key, (completedByDay.get(key) || 0) + 1);
  });

  const weeklyLearningActivity = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setUTCDate(today.getUTCDate() - 6 + index);
    const key = dayKey(date);
    return {
      date: key,
      label: new Intl.DateTimeFormat('en', { weekday: 'short', timeZone: 'UTC' }).format(date),
      completed: completedByDay.get(key) || 0,
    };
  });
  const monthlyLearningActivity = Array.from({ length: 4 }, (_, index) => ({
    label: ['3 weeks ago', '2 weeks ago', 'Last week', 'This week'][index],
    completed: 0,
  }));

  completed.forEach((item) => {
    const age = daysBetween(today, toDateOnly(item.completedAt));
    if (age >= 0 && age < 28) {
      const periodIndex = 3 - Math.floor(age / 7);
      monthlyLearningActivity[periodIndex].completed += 1;
    }
  });

  const activeDays = new Set(
    completed
      .map((item) => dayKey(item.completedAt))
      .filter((key) => key && daysBetween(today, new Date(`${key}T00:00:00.000Z`)) >= 0)
  );
  let learningStreak = 0;
  const todayKey = dayKey(today);
  const yesterday = new Date(today);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  let cursor = activeDays.has(todayKey) ? today : activeDays.has(dayKey(yesterday)) ? yesterday : null;

  while (cursor && activeDays.has(dayKey(cursor))) {
    learningStreak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  return { completed, weeklyLearningActivity, monthlyLearningActivity, learningStreak };
};

const buildRecentActivities = ({ skills, assessments, resumes, completedLearning }) => [
  ...assessments.map((item) => {
    const date = dateOrNull(item.assessedAt || item.createdAt);
    return date ? {
      id: `assessment-${item.id || item._id || date.getTime()}`,
      title: item.assessmentType === 'technical-test'
        ? `${item.category || 'Technical'} assessment completed`
        : 'Career profile assessed',
      description: item.matchScore === null || item.matchScore === undefined
        ? 'No role-specific score is configured'
        : `${Number(item.matchScore) || 0}% score`,
      date: date.toISOString(),
      type: 'assessment',
    } : null;
  }),
  ...resumes.map((item) => {
    const date = dateOrNull(item.uploadedAt || item.createdAt);
    return date ? {
      id: `resume-${item.id || item._id || date.getTime()}`,
      title: 'Resume analyzed',
      description: item.atsScore === null || item.atsScore === undefined
        ? `No role-specific ATS estimate is available for ${item.targetCareer || 'this career'}`
        : `${Number(item.atsScore) || 0}% ATS estimate for ${item.targetCareer || 'your target role'}`,
      date: date.toISOString(),
      type: 'resume',
    } : null;
  }),
  ...completedLearning.map((item) => {
    const date = dateOrNull(item.completedAt);
    return date ? {
      id: `learning-${item.id || item._id || `${item.skill}-${date.getTime()}`}`,
      title: 'Learning task completed',
      description: `${item.skill} · ${item.level} · ${item.career}`,
      date: date.toISOString(),
      type: 'learning',
    } : null;
  }),
  ...skills.map((item) => {
    const date = dateOrNull(item.updatedAt || item.createdAt);
    return date ? {
      id: `skill-${item.id || item._id || `${item.name}-${date.getTime()}`}`,
      title: 'Skill profile updated',
      description: `${item.name} · ${item.proficiency || 'Beginner'}`,
      date: date.toISOString(),
      type: 'skill',
    } : null;
  }),
].filter(Boolean).sort((left, right) => new Date(right.date) - new Date(left.date)).slice(0, 6);

export const getDashboardStats = async (req, res) => {
  const userId = normalizeUserId(req.user.id);
  let skills;
  let assessments;
  let resumes;
  let recommendations;
  let learning;
  let profile;

  if (useMemoryStore()) {
    profile = inMemoryStore.users.find((item) => normalizeUserId(item.id) === userId) || {};
    skills = inMemoryStore.skills.filter((item) => normalizeUserId(item.userId) === userId);
    assessments = inMemoryStore.assessments.filter((item) => normalizeUserId(item.userId) === userId);
    resumes = inMemoryStore.resumes.filter((item) => normalizeUserId(item.userId) === userId);
    recommendations = inMemoryStore.recommendations.filter((item) => normalizeUserId(item.userId) === userId);
    learning = inMemoryStore.learningProgress.filter((item) => normalizeUserId(item.userId) === userId);
  } else {
    [profile, skills, assessments, resumes, recommendations, learning] = await Promise.all([
      User.findById(userId).select('preferredCareer desiredSkills interests careerDomains careerGoals educationBackground currentCourse'),
      Skill.find({ userId }).sort({ updatedAt: -1 }),
      Assessment.find({ userId }).sort({ assessedAt: -1 }),
      Resume.find({ userId }).sort({ uploadedAt: -1 }),
      Recommendation.find({ userId }),
      LearningProgress.find({ userId }),
    ]);
  }

  assessments.sort((left, right) => new Date(right.assessedAt) - new Date(left.assessedAt));
  resumes.sort((left, right) => new Date(right.uploadedAt) - new Date(left.uploadedAt));

  const skillsByName = new Map(skills.map((item) => [normalizeSkill(item.name), item]));
  const preferredCareer = findCareer(profile?.preferredCareer);
  const domainCareers = careerCatalog.filter((career) => (profile?.careerDomains || []).includes(career.domain));
  const skillTargets = preferredCareer?.requiredSkills || domainCareers[0]?.requiredSkills || skills.map((skill) => skill.name);
  const hasAssessedSkills = skills.some((skill) =>
    Number.isFinite(proficiencyScore[String(skill.proficiency || '').toLowerCase()])
  );
  const skillScore = hasAssessedSkills ? Math.round(skillTargets.reduce((total, name) => {
    const skill = skillsByName.get(normalizeSkill(name));
    return total + (proficiencyScore[String(skill?.proficiency || '').toLowerCase()] || 0);
  }, 0) / Math.max(skillTargets.length, 1)) : null;
  const technicalAssessments = assessments.filter((item) => item.assessmentType === 'technical-test');
  const latestScoredAssessment = technicalAssessments.find((item) =>
    item.matchScore !== null && item.matchScore !== undefined && Number.isFinite(Number(item.matchScore))
  );
  const latestAssessmentScore = latestScoredAssessment ? Number(latestScoredAssessment.matchScore) : null;
  const latestResumeScore = resumes[0] && resumes[0].atsScore !== null && resumes[0].atsScore !== undefined
    ? Number(resumes[0].atsScore)
    : null;
  const readinessParts = { skillScore, assessmentScore: latestAssessmentScore, resumeScore: latestResumeScore };
  const availableSignals = Object.entries(readinessWeights).filter(([, weight]) => weight > 0)
    .map(([key, weight]) => ({ score: readinessParts[key], weight }))
    .filter(({ score }) => Number.isFinite(score));
  const readinessWeightTotal = availableSignals.reduce((total, signal) => total + signal.weight, 0);
  const careerReadiness = readinessWeightTotal
    ? Math.round(availableSignals.reduce((total, signal) => total + signal.score * signal.weight, 0) / readinessWeightTotal)
    : null;

  const profileInterests = [...(profile?.interests || []), ...(profile?.careerGoals || [])]
    .flatMap((item) => item.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length >= 4));
  const educationText = `${profile?.educationBackground || ''} ${profile?.currentCourse || ''}`.toLowerCase();
  const careerMatches = careerCatalog.map((career) => {
    const matchingSkills = career.requiredSkills.filter((name) => skillsByName.has(normalizeSkill(name)));
    const missingSkills = career.requiredSkills.filter((name) => !skillsByName.has(normalizeSkill(name)));
    const careerTerms = new Set([career.title, career.domain, ...career.requiredSkills]
      .flatMap((term) => term.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length >= 4)));
    const interestMatches = new Set(profileInterests.filter((term) => careerTerms.has(term))).size;
    const educationMatches = (career.educationKeywords || []).some((keyword) => educationText.includes(keyword.toLowerCase()));
    const preferredMatch = preferredCareer?.title === career.title;
    const domainMatch = (profile?.careerDomains || []).includes(career.domain);
    const desiredMatchCount = career.requiredSkills.filter((skill) => (profile?.desiredSkills || [])
      .some((desired) => normalizeSkill(desired) === normalizeSkill(skill))).length;
    const skillScore = Math.round((matchingSkills.length / Math.max(career.requiredSkills.length, 1)) * 50);
    const domainScore = domainMatch ? 15 : 0;
    const interestScore = Math.min(10, interestMatches * 2);
    const preferredScore = preferredMatch ? 10 : 0;
    const desiredScore = Math.round((desiredMatchCount / Math.max(career.requiredSkills.length, 1)) * 10);
    const educationScore = educationMatches ? 5 : 0;
    const matchScore = skillScore + domainScore + interestScore + preferredScore + desiredScore + educationScore;
    return {
      title: career.title,
      domain: career.domain,
      description: career.description,
      requiredSkills: career.requiredSkills,
      matchingSkills,
      missingSkills,
      qualifications: career.qualifications,
      licensingRequirements: career.licensingRequirements,
      matchScore,
    };
  }).filter((career) => career.matchScore > 0)
    .sort((left, right) => right.matchScore - left.matchScore || left.title.localeCompare(right.title))
    .slice(0, 4);

  const { completed, weeklyLearningActivity, monthlyLearningActivity, learningStreak } = buildLearningActivity(learning, new Date());
  const completedAssessments = technicalAssessments.length;
  const totalLearningItems = learning.length;
  const completedLearningItems = completed.length;
  const learningProgress = totalLearningItems
    ? Math.round((completedLearningItems / totalLearningItems) * 100)
    : 0;
  const trackedSkillNames = [...new Set([
    ...(profile?.desiredSkills || []),
    ...(preferredCareer?.requiredSkills || []),
    ...(domainCareers[0]?.requiredSkills || []),
    ...skills.map((item) => item.name),
  ])].slice(0, 10);
  const featuredSkillLevels = trackedSkillNames.map((name) => {
    const skill = skillsByName.get(normalizeSkill(name));
    const value = skill
      ? proficiencyScore[String(skill.proficiency || '').toLowerCase()] ?? null
      : null;
    return {
      name,
      value,
      targetValue: 100,
      proficiency: skill?.proficiency || null,
      category: skill?.category || (profile?.desiredSkills?.includes(name) ? 'Learning goal' : 'Career goal'),
    };
  });
  const skillDistributionByCategory = new Map();
  skills.forEach((skill) => {
    const category = String(skill.category || 'Uncategorized');
    skillDistributionByCategory.set(category, (skillDistributionByCategory.get(category) || 0) + 1);
  });
  const skillDistribution = [...skillDistributionByCategory.entries()]
    .map(([category, count]) => ({ category, count }))
    .sort((left, right) => right.count - left.count || left.category.localeCompare(right.category));
  const assessmentHistory = technicalAssessments
    .filter((item) => item.matchScore !== null && item.matchScore !== undefined && Number.isFinite(Number(item.matchScore)))
    .slice(0, 6).reverse().map((item) => ({
    category: item.category || 'Technical',
    score: Number(item.matchScore) || 0,
    date: dateOrNull(item.assessedAt || item.createdAt)?.toISOString() || '',
  })).filter((item) => item.date);
  const bestMatch = [...careerMatches].sort((left, right) => right.matchScore - left.matchScore)[0];
  const readinessSuggestions = [];
  if (!skills.length) readinessSuggestions.push('Add your current skills to see role matches and a personalized skills score.');
  else if (bestMatch?.missingSkills.length) readinessSuggestions.push(`Build ${bestMatch.missingSkills.slice(0, 2).join(' and ')} to strengthen your ${bestMatch.title} match.`);
  if (latestAssessmentScore === null) readinessSuggestions.push('Complete a technical assessment to add a verified score to your readiness profile.');
  if (latestResumeScore === null) readinessSuggestions.push('Upload a resume to include a role-specific ATS estimate in your readiness score.');
  if (!readinessSuggestions.length) readinessSuggestions.push('Keep your profile current and complete roadmap tasks to continue building career momentum.');

  const achievements = [
    { id: 'assessment', title: 'Assessment starter', description: `${completedAssessments} technical assessment${completedAssessments === 1 ? '' : 's'} completed`, unlocked: completedAssessments > 0 },
    { id: 'learning', title: 'Learning milestone', description: `${completedLearningItems} roadmap task${completedLearningItems === 1 ? '' : 's'} completed`, unlocked: completedLearningItems > 0 },
    { id: 'streak', title: 'Consistency streak', description: `${learningStreak} day${learningStreak === 1 ? '' : 's'} in a row`, unlocked: learningStreak >= 3 },
    { id: 'skills', title: 'Skill builder', description: `${skills.length} skill${skills.length === 1 ? '' : 's'} in your profile`, unlocked: skills.length >= 3 },
  ];

  return res.json({
    totalSkills: skills.length,
    skillAssessmentScore: latestAssessmentScore,
    careerReadiness,
    readinessParts,
    readinessSuggestions,
    savedCareerPaths: new Set(recommendations.map((item) => item.recommendedCareer)).size,
    careerMatches,
    learningProgress,
    completedLearningItems,
    totalLearningItems,
    learningStreak,
    learningPoints: (completedLearningItems * 10) + (completedAssessments * 25),
    completedAssessments,
    achievements,
    featuredSkillLevels,
    skillDistribution,
    weeklyLearningActivity,
    monthlyLearningActivity,
    assessmentHistory,
    recentActivities: buildRecentActivities({ skills, assessments, resumes, completedLearning: completed }),
  });
};
