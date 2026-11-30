import { GoogleGenerativeAI } from '@google/generative-ai';

const getModel = () => {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return null;
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  return genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
};

export const isGeminiConfigured = () => Boolean(process.env.GEMINI_API_KEY);

const parseJsonResponse = async (model, prompt) => {
  const response = await model.generateContent(prompt);
  const cleanedText = response.response.text()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  return JSON.parse(cleanedText);
};

export const analyzeSkillsWithGemini = async (payload) => {
  const model = getModel();

  if (!model) {
    return null;
  }

  const prompt = `You are a career-learning advisor. Return valid JSON only with this shape:
{"recommendations":["..."]}
Give up to five concise, qualitative next steps. Do not assign scores, infer proficiency, or claim the learner has skills not listed in the profile.

Saved student profile:
${JSON.stringify(payload, null, 2)}`;

  try {
    return await parseJsonResponse(model, prompt);
  } catch (error) {
    console.error('Gemini analysis failed:', error.message);
    return null;
  }
};

export const analyzeResumeWithGemini = async ({ text, targetCareer, extractedSkills }) => {
  const model = getModel();
  if (!model) return null;

  return parseJsonResponse(model, `Review this resume for the target role ${JSON.stringify(targetCareer)}.
Return JSON only with {"suggestions":["..."],"summary":"..."}.
Do not invent qualifications or claim that a candidate has a skill unless the resume text supports it.
Extracted skills: ${JSON.stringify(extractedSkills)}
Resume text:
${text.slice(0, 12000)}`);
};

export const evaluateMockInterviewAnswer = async ({ role, question, answer }) => {
  const model = getModel();
  if (!model) return null;

  return parseJsonResponse(model, `Evaluate a job interview answer for ${JSON.stringify(role)}.
Return JSON only: {"score":0,"feedback":"...","strengths":["..."],"improvement":"..."}.
Be constructive, evidence-based, and do not infer experience not stated in the answer.
Question: ${JSON.stringify(question)}
Answer: ${JSON.stringify(answer)}`);
};

export const answerCareerQuestion = async ({ messages, profile }) => {
  const model = getModel();
  if (!model) return null;

  const conversation = messages.slice(-10).map(({ role, content }) => `${role}: ${content}`).join('\n');
  const response = await model.generateContent(`You are SkillSync AI's career guidance assistant.
Give practical, supportive career guidance. Be transparent about uncertainty and do not claim access to live job listings.
Student profile: ${JSON.stringify(profile)}
Recent conversation:
${conversation}`);
  return response.response.text().trim();
};

export const generatePortfolioCopy = async ({ name, headline, projects, skills }) => {
  const model = getModel();
  if (!model) return null;

  return parseJsonResponse(model, `Write a concise professional portfolio bio for ${JSON.stringify(name)}.
Return JSON only with {"bio":"..."}.
Use only the supplied experience evidence; do not fabricate employers, credentials, or outcomes.
Headline: ${JSON.stringify(headline)}
Skills: ${JSON.stringify(skills)}
Projects: ${JSON.stringify(projects)}`);
};

export const generateFlashcardsWithGemini = async ({ topic, count, difficulty, profile }) => {
  const model = getModel();
  if (!model) return null;

  return parseJsonResponse(model, `Create exactly ${count} accurate study flashcards about ${JSON.stringify(topic)} at ${JSON.stringify(difficulty)} level.
Use the student's learning preferences only to guide concise wording: ${JSON.stringify(profile.learningPreferences || [])}.
Return JSON only with this shape: {"cards":[{"front":"a clear question or prompt","back":"a concise answer"}]}.
Keep each front and back under 400 characters. Do not invent statistics or citations.`);
};

export const generateQuizWithGemini = async ({ topic, count, difficulty, questionType, profile }) => {
  const model = getModel();
  if (!model) return null;

  return parseJsonResponse(model, `Create exactly ${count} original multiple-choice assessment questions about ${JSON.stringify(topic)} at ${JSON.stringify(difficulty)} level.
Use this question style: ${JSON.stringify(questionType)}. Questions should be appropriate for learners across educational and professional backgrounds, and must have exactly four distinct plausible answer options with exactly one correct answer.
Use relevant profile context only to tailor examples, not to assume expertise: ${JSON.stringify(profile)}.
Return JSON only with this shape:
{"questions":[{"question":"...","options":["...","...","...","..."],"correctAnswer":0,"topic":"...","explanation":"..."}]}
correctAnswer must be a zero-based integer from 0 to 3. Each explanation should briefly establish why the answer is correct. Keep questions unambiguous and factually grounded; do not fabricate sources, current events, credentials, or statistics.`);
};
