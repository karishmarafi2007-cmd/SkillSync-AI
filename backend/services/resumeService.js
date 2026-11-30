import { careerCatalog, careerSkillMap, findCareer } from './careerCatalog.js';

const commonSkills = [
  'JavaScript', 'React.js', 'React', 'Node.js', 'Express', 'MongoDB', 'Python', 'Java',
  'C++', 'C Programming', 'SQL', 'HTML', 'CSS', 'Git', 'REST API', 'API',
  'Machine Learning', 'Data Analysis', 'Responsive Web Design', 'TypeScript', 'AWS',
  'Docker', 'Figma', 'Next.js', 'Django', 'Flask', 'Power BI', 'Tableau', 'Firebase',
  'UI/UX', 'Excel', 'Communication', 'Problem Solving',
];
const recognizedSkills = [...new Set([
  ...commonSkills,
  ...careerCatalog.flatMap((career) => career.requiredSkills),
])];
const nonTechnicalSkillCategories = new Map([
  ['communication', 'Communication'],
  ['customer service', 'Communication'],
  ['editing', 'Communication'],
  ['leadership', 'Leadership'],
  ['attention to detail', 'Professional'],
  ['critical thinking', 'Professional'],
  ['organization', 'Professional'],
  ['problem solving', 'Professional'],
  ['teamwork', 'Professional'],
  ['time management', 'Professional'],
  ['figma', 'Creative'],
  ['graphic design', 'Creative'],
  ['ui/ux', 'Creative'],
  ['visual design', 'Creative'],
  ['writing', 'Communication'],
]);

export const getResumeSkillCategory = (skill) => {
  const name = String(skill || '').toLowerCase();
  return nonTechnicalSkillCategories.get(name)
    || (commonSkills.includes(skill) ? 'Technical' : 'Domain-specific');
};

const normalize = (value) => value.toLowerCase().replace(/[^a-z0-9+#]/g, '');

export const extractResumeInsights = (text = '') => {
  const foundSkills = [...new Set(recognizedSkills.filter((skill) => {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^a-z0-9+#])${escaped}([^a-z0-9+#]|$)`, 'i').test(text);
  }))];

  const educationLines = text.split(/\r?\n/).map((line) => line.trim()).filter((line) =>
    /\b(bachelor|master|ph\.?d|degree|university|college|b\.?tech|m\.?tech|b\.?sc|m\.?sc|computer science|information technology|accounting|commerce|nursing|healthcare|education|humanities|agriculture|architecture|culinary|apprenticeship)\b/i.test(line)
  );
  const experienceLines = text.split(/\r?\n/).map((line) => line.trim()).filter((line) =>
    /\b(experience|internship|engineer|developer|analyst|designer|manager|teacher|nurse|accountant|technician|journalist|chef|electrician|worked|employment)\b/i.test(line)
  );

  return {
    extractedSkills: foundSkills,
    education: educationLines.slice(0, 3).join(' | ') || 'Education details not clearly identified.',
    experience: experienceLines.slice(0, 5).join(' | ') || 'Experience details not clearly identified.',
  };
};

export const createAtsAnalysis = (text, insights, targetCareer = 'Frontend Developer') => {
  const canonicalCareer = findCareer(targetCareer)?.title || targetCareer;
  const requiredSkills = careerSkillMap[canonicalCareer] || [];
  const extracted = new Set(insights.extractedSkills.map(normalize));
  const missingSkills = requiredSkills.filter((skill) => !extracted.has(normalize(skill)));
  const matchedRatio = requiredSkills.length
    ? (requiredSkills.length - missingSkills.length) / requiredSkills.length
    : null;
  const sectionChecks = [
    /\b(education|university|college|bachelor|master|degree)\b/i.test(text),
    /\b(experience|employment|internship|work history)\b/i.test(text),
    /\b(projects?|portfolio)\b/i.test(text),
    /\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/i.test(text),
  ];
  const sectionScore = sectionChecks.filter(Boolean).length * 5;
  const atsScore = matchedRatio === null
    ? null
    : Math.min(100, Math.round(matchedRatio * 80 + sectionScore));
  const suggestions = [];

  if (!sectionChecks[0]) suggestions.push('Add a clearly titled Education section with your qualification and institution.');
  if (!sectionChecks[1]) suggestions.push('Add an Experience section with role titles, dates, and measurable outcomes.');
  if (!sectionChecks[2]) suggestions.push('Include relevant projects with your contribution, technology, and results.');
  if (!sectionChecks[3]) suggestions.push('Include a professional email address in the resume header.');
  if (missingSkills.length) suggestions.push(`For ${targetCareer}, demonstrate these skills where relevant: ${missingSkills.slice(0, 5).join(', ')}.`);
  if (matchedRatio === null) suggestions.push('No standard skill map is configured for this career, so a role-specific ATS score is unavailable.');
  if (text.trim().length < 800) suggestions.push('Add concise, specific evidence of your impact; very short resumes may omit useful context.');
  if (!suggestions.length) suggestions.push('Your resume covers the mapped role keywords and sections. Tailor achievements to each job description.');

  return { atsScore, missingSkills, suggestions, hasRoleSkillMap: matchedRatio !== null, analysisProvider: 'rules' };
};

