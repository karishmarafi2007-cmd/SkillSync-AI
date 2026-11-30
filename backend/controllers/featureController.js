import mongoose from 'mongoose';
import { randomInt } from 'node:crypto';
import Assessment from '../models/Assessment.js';
import Certificate from '../models/Certificate.js';
import InterviewSession from '../models/InterviewSession.js';
import LearningProgress from '../models/LearningProgress.js';
import Portfolio from '../models/Portfolio.js';
import Recommendation from '../models/Recommendation.js';
import Skill from '../models/Skill.js';
import StudyPlan from '../models/StudyPlan.js';
import User from '../models/User.js';
import QuizSession from '../models/QuizSession.js';
import { randomUUID } from 'node:crypto';
import { careerCatalog, findCareer } from '../services/careerCatalog.js';
import { inMemoryStore, createId } from '../services/fallbackStore.js';
import { buildAssessmentAnalytics, evaluateAssessment, validateGeneratedQuestions } from '../services/assessmentService.js';
import {
  answerCareerQuestion,
  evaluateMockInterviewAnswer,
  generateFlashcardsWithGemini,
  generatePortfolioCopy,
  generateQuizWithGemini,
  isGeminiConfigured,
} from '../services/geminiService.js';

const useMemoryStore = () => !process.env.MONGO_URI || mongoose.connection.readyState !== 1;
const userIdOf = (req) => String(req.user.id || '');
const isValidPlanDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};
const normalizeUrl = (value) => {
  if (!value) return '';
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : '';
  } catch {
    return '';
  }
};

const questions = [
  { id: 'js-1', category: 'JavaScript', topic: 'Variables', difficulty: 'Beginner', language: 'JavaScript', question: 'Which declaration creates a block-scoped variable that can be reassigned?', options: ['var', 'let', 'const', 'static'], correct: 1, explanation: '`let` is block-scoped and can be reassigned.' },
  { id: 'js-2', category: 'JavaScript', topic: 'Arrays', difficulty: 'Intermediate', language: 'JavaScript', question: 'What does Array.prototype.map return?', options: ['The original array', 'A new transformed array', 'A boolean', 'The first matching item'], correct: 1, explanation: '`map` returns a new array containing each callback result.' },
  { id: 'js-3', category: 'JavaScript', topic: 'Operators', difficulty: 'Beginner', language: 'JavaScript', question: 'Which operator checks both value and type equality?', options: ['==', '===', '=', '!='], correct: 1, explanation: '`===` performs strict equality without type coercion.' },
  { id: 'js-4', category: 'JavaScript', topic: 'Async programming', difficulty: 'Advanced', language: 'JavaScript', question: 'When does a promise callback registered with `.then()` normally run?', options: ['Before the current call stack finishes', 'In a microtask after the current stack finishes', 'Only after a timer fires', 'On a separate operating-system thread'], correct: 1, explanation: 'Promise reactions are queued as microtasks and run after the current JavaScript stack.' },
  { id: 'web-1', category: 'Web Development', topic: 'HTML semantics', difficulty: 'Beginner', question: 'Which HTML element is best for the primary content of a page?', options: ['<section>', '<main>', '<aside>', '<summary>'], correct: 1, explanation: '`<main>` identifies the dominant page content.' },
  { id: 'web-2', category: 'Web Development', topic: 'CSS layout', difficulty: 'Beginner', question: 'Which CSS layout is designed for one-dimensional rows or columns?', options: ['Float', 'Flexbox', 'Positioning', 'Table layout'], correct: 1, explanation: 'Flexbox is designed for one-dimensional layouts.' },
  { id: 'web-3', category: 'Web Development', topic: 'HTTP', difficulty: 'Intermediate', question: 'Which HTTP status code normally means a resource was created?', options: ['200', '201', '204', '304'], correct: 1, explanation: '`201 Created` indicates successful resource creation.' },
  { id: 'web-4', category: 'Web Development', topic: 'Accessibility', difficulty: 'Advanced', question: 'Which practice best supports an accessible form field?', options: ['Use placeholder text as the only label', 'Associate a visible label with the input', 'Remove focus outlines', 'Use color alone to show errors'], correct: 1, explanation: 'An explicit label gives assistive technology and users a durable name for the field.' },
  { id: 'python-1', category: 'Python', topic: 'Collections', difficulty: 'Beginner', language: 'Python', question: 'Which Python collection is ordered and mutable?', options: ['tuple', 'list', 'frozenset', 'str'], correct: 1, explanation: 'Lists preserve order and can be modified.' },
  { id: 'python-2', category: 'Python', topic: 'Dictionaries', difficulty: 'Intermediate', language: 'Python', question: 'What is the result of `len({"a": 1, "b": 2})`?', options: ['1', '2', '3', 'An error'], correct: 1, explanation: '`len` on a dictionary returns its number of keys.' },
  { id: 'python-3', category: 'Python', topic: 'Exceptions', difficulty: 'Beginner', language: 'Python', question: 'Which keyword handles an exception?', options: ['catch', 'except', 'rescue', 'handle'], correct: 1, explanation: 'Python uses `except` in a try/except block.' },
  { id: 'python-4', category: 'Python', topic: 'Iterators', difficulty: 'Advanced', language: 'Python', question: 'What does a generator function yield between successive calls to `next()`?', options: ['Every value at once as a list', 'One next value while preserving its execution state', 'Only its return annotation', 'A copy of its source code'], correct: 1, explanation: 'A generator suspends at `yield` and resumes with its local state on the next request.' },
  { id: 'apt-1', category: 'Aptitude', topic: 'Percentages', difficulty: 'Beginner', question: 'A course costs $80 and has a 25% discount. What is the discounted price?', options: ['$20', '$55', '$60', '$75'], correct: 2, explanation: '25% of $80 is $20, so the discounted price is $60.' },
  { id: 'apt-2', category: 'Aptitude', topic: 'Averages', difficulty: 'Intermediate', question: 'What is the mean of 4, 6, 9, and 11?', options: ['7', '7.5', '8', '9'], correct: 1, explanation: 'The sum is 30; dividing by 4 gives a mean of 7.5.' },
  { id: 'apt-3', category: 'Aptitude', topic: 'Ratios', difficulty: 'Advanced', question: 'A team has a developer-to-designer ratio of 3:2 and 25 people. How many are developers?', options: ['10', '12', '15', '18'], correct: 2, explanation: 'There are five ratio parts; each part is 5 people, so developers total 15.' },
  { id: 'logic-1', category: 'Logical Reasoning', topic: 'Sequences', difficulty: 'Beginner', question: 'What number comes next in the sequence 2, 4, 8, 16?', options: ['18', '24', '30', '32'], correct: 3, explanation: 'Each number is multiplied by two.' },
  { id: 'logic-2', category: 'Logical Reasoning', topic: 'Deduction', difficulty: 'Intermediate', question: 'All APIs in a service are authenticated. Endpoint /v1/items is an API in that service. What follows?', options: ['/v1/items is authenticated', 'All authenticated routes are APIs', '/v1/items is public', 'The service has no other routes'], correct: 0, explanation: 'The endpoint belongs to the stated set of authenticated APIs.' },
  { id: 'logic-3', category: 'Logical Reasoning', topic: 'Patterns', difficulty: 'Advanced', question: 'What number completes the pattern 1, 4, 9, 16, __?', options: ['20', '24', '25', '36'], correct: 2, explanation: 'These are consecutive squares: 1², 2², 3², 4², then 5².' },
  { id: 'debug-1', category: 'Debugging', topic: 'Python indexing', difficulty: 'Beginner', language: 'Python', question: 'A loop reads `items[i + 1]` for every `i` in `range(len(items))`. What is the likely issue?', options: ['The first item is skipped', 'The final iteration accesses beyond the list', 'Lists cannot be indexed', 'The loop executes once only'], correct: 1, explanation: 'At the final index, `i + 1` is outside the list bounds.' },
  { id: 'debug-2', category: 'Debugging', topic: 'JavaScript mutation', difficulty: 'Intermediate', language: 'JavaScript', question: 'A function sorts a caller-provided array, but the caller expects the original order to remain. What should the function do?', options: ['Sort a copy of the array', 'Call sort twice', 'Convert every value to a string', 'Return the array length'], correct: 0, explanation: 'Array sort mutates its receiver; copying first preserves the caller’s array.' },
  { id: 'debug-3', category: 'Debugging', topic: 'C pointers', difficulty: 'Advanced', language: 'C Programming', question: 'A C function dereferences a pointer that may be NULL. What is the safest immediate correction?', options: ['Check the pointer before dereferencing', 'Cast it to an integer', 'Increment it once', 'Ignore the return value'], correct: 0, explanation: 'Validate a pointer before dereferencing it to avoid undefined behavior.' },
  { id: 'code-js-1', category: 'Coding Challenges', topic: 'Array reduction', difficulty: 'Beginner', language: 'JavaScript', question: 'Which built-in method is commonly used to combine an array into one accumulated value?', options: ['map', 'filter', 'reduce', 'find'], correct: 2, explanation: '`reduce` applies an accumulator function across an array.' },
  { id: 'code-py-1', category: 'Coding Challenges', topic: 'List comprehension', difficulty: 'Intermediate', language: 'Python', question: 'Which expression creates a list of squares for values in `values`?', options: ['[x * x for x in values]', '{x * x for x in values}', 'values.square()', 'square(values)'], correct: 0, explanation: 'A list comprehension can transform each value into its square.' },
  { id: 'code-c-1', category: 'Coding Challenges', topic: 'C arrays', difficulty: 'Advanced', language: 'C Programming', question: 'In C, what information must be passed alongside an array pointer to safely iterate its elements?', options: ['The array length', 'The file name', 'The compiler version', 'The variable’s color'], correct: 0, explanation: 'A pointer alone does not carry the array length; the size must be tracked separately.' },
  { id: 'fin-1', category: 'Accounting and Finance', topic: 'Accounting equation', difficulty: 'Beginner', question: 'Which equation is the foundation of double-entry accounting?', options: ['Assets = Liabilities + Equity', 'Revenue = Assets + Expenses', 'Cash = Profit + Debt', 'Equity = Revenue − Assets'], correct: 0, explanation: 'The accounting equation balances assets against liabilities and owners’ equity.' },
  { id: 'fin-2', category: 'Accounting and Finance', topic: 'Cash flow', difficulty: 'Intermediate', question: 'A business records a sale on credit. When is the sale normally recorded under accrual accounting?', options: ['When the customer pays', 'When the revenue is earned', 'At the end of the financial year only', 'When inventory is reordered'], correct: 1, explanation: 'Accrual accounting records revenue when earned, even if payment arrives later.' },
  { id: 'fin-3', category: 'Accounting and Finance', topic: 'Financial ratios', difficulty: 'Advanced', question: 'A current ratio below 1 most directly signals that current liabilities exceed what?', options: ['Total assets', 'Current assets', 'Long-term debt', 'Net income'], correct: 1, explanation: 'The current ratio compares current assets with current liabilities.' },
  { id: 'comm-1', category: 'Communication', topic: 'Active listening', difficulty: 'Beginner', question: 'Which response best demonstrates active listening?', options: ['Interrupting to propose a solution', 'Paraphrasing the speaker’s point and checking understanding', 'Changing the subject to a similar story', 'Preparing a reply while the speaker talks'], correct: 1, explanation: 'Paraphrasing and checking understanding confirms the message before responding.' },
  { id: 'comm-2', category: 'Communication', topic: 'Audience awareness', difficulty: 'Intermediate', question: 'You are explaining a complex process to a new audience. What is the best first step?', options: ['Use as much technical language as possible', 'Ask what the audience already knows and what they need', 'Share every detail in one message', 'Avoid examples'], correct: 1, explanation: 'Audience needs and prior knowledge guide useful level and format.' },
  { id: 'comm-3', category: 'Communication', topic: 'Constructive feedback', difficulty: 'Advanced', question: 'Which feedback is most actionable?', options: ['“This is not good.”', '“Try harder next time.”', '“The report needs a source for the cost estimate; add it before Friday.”', '“Everyone has opinions about this.”'], correct: 2, explanation: 'Specific observations, a clear next action, and a timeframe support improvement.' },
  { id: 'eng-1', category: 'English Language', topic: 'Grammar', difficulty: 'Beginner', question: 'Choose the grammatically correct sentence.', options: ['The list of tasks are ready.', 'The list of tasks is ready.', 'The list of tasks were ready.', 'The list of tasks be ready.'], correct: 1, explanation: 'The subject is “list,” which is singular, so the verb is “is.”' },
  { id: 'eng-2', category: 'English Language', topic: 'Clear writing', difficulty: 'Intermediate', question: 'Which revision is clearest? “Due to the fact that the event was postponed, we will meet later.”', options: ['Because the event was postponed, we will meet later.', 'In relation to the postponement of the event, later we meet.', 'The event, which was postponed, is the reason we will meet at a later time.', 'We will meet later, due to the fact of the postponement.'], correct: 0, explanation: 'The revision keeps the meaning while using direct, concise language.' },
  { id: 'eng-3', category: 'English Language', topic: 'Reading comprehension', difficulty: 'Advanced', question: 'A passage says a policy “may reduce delays, although further review is needed.” Which conclusion is supported?', options: ['The policy has eliminated delays.', 'The policy is guaranteed to work.', 'The policy could help, but its effect is not yet confirmed.', 'The review has been completed.'], correct: 2, explanation: '“May” and “further review is needed” express possibility, not a confirmed outcome.' },
  { id: 'num-1', category: 'Numerical Aptitude', topic: 'Percent change', difficulty: 'Beginner', question: 'A quantity rises from 40 to 50. What is the percentage increase?', options: ['10%', '20%', '25%', '50%'], correct: 2, explanation: 'The increase is 10; 10 divided by the original 40 equals 25%.' },
  { id: 'num-2', category: 'Numerical Aptitude', topic: 'Unit rates', difficulty: 'Intermediate', question: 'A vehicle travels 180 km in 3 hours at a constant speed. What is its average speed?', options: ['45 km/h', '50 km/h', '60 km/h', '90 km/h'], correct: 2, explanation: 'Average speed is distance divided by time: 180 ÷ 3 = 60 km/h.' },
  { id: 'creative-1', category: 'Creative Thinking', topic: 'Idea generation', difficulty: 'Beginner', question: 'During early brainstorming, which practice best encourages a range of ideas?', options: ['Critique each idea as soon as it is shared', 'Generate options before evaluating them', 'Choose the first idea and stop', 'Let only the most senior person suggest ideas'], correct: 1, explanation: 'Separating idea generation from evaluation helps surface more alternatives.' },
  { id: 'creative-2', category: 'Creative Thinking', topic: 'Design constraints', difficulty: 'Intermediate', question: 'A team has a small budget and must improve a service. What is a useful creative response?', options: ['Ignore the budget', 'Reframe the challenge and test low-cost prototypes', 'Wait until the budget changes', 'Copy a solution without checking user needs'], correct: 1, explanation: 'Reframing and inexpensive prototypes let teams learn within constraints.' },
  { id: 'mgmt-1', category: 'Management Essentials', topic: 'Goal setting', difficulty: 'Beginner', question: 'Which goal is most measurable?', options: ['Improve service soon', 'Make customers happier', 'Reduce average response time from 8 to 6 hours by June', 'Work more efficiently'], correct: 2, explanation: 'It specifies a measurable outcome and a deadline.' },
  { id: 'mgmt-2', category: 'Management Essentials', topic: 'Delegation', difficulty: 'Intermediate', question: 'When delegating a task, what should a manager clarify?', options: ['Expected outcome, decision authority, and check-in points', 'Only the task title', 'That the employee must not ask questions', 'That no deadline is needed'], correct: 0, explanation: 'Clear outcomes, boundaries, and support make delegated work actionable.' },
  { id: 'science-1', category: 'Science and Research', topic: 'Experimental design', difficulty: 'Beginner', question: 'In a controlled experiment, why include a comparison or control group?', options: ['To make every result identical', 'To help distinguish the treatment effect from other factors', 'To increase the number of variables', 'To avoid recording measurements'], correct: 1, explanation: 'A comparison group helps researchers assess whether the treatment is associated with a difference.' },
  { id: 'science-2', category: 'Science and Research', topic: 'Evidence quality', difficulty: 'Intermediate', question: 'A study has a small, non-random sample. What is the most responsible interpretation?', options: ['Its result proves the same effect for everyone', 'Its result is useful but may not generalize broadly', 'Sample size never affects confidence', 'The result should be hidden'], correct: 1, explanation: 'Sampling limitations affect how confidently findings can be generalized.' },
  { id: 'health-1', category: 'Healthcare Foundations', topic: 'Infection prevention', difficulty: 'Beginner', question: 'Which action is a routine part of preventing healthcare-associated infections?', options: ['Perform hand hygiene at the appropriate moments', 'Reuse single-use equipment', 'Skip cleaning between patients', 'Share personal protective equipment'], correct: 0, explanation: 'Hand hygiene is a core infection-prevention practice; follow local clinical protocols.' },
  { id: 'health-2', category: 'Healthcare Foundations', topic: 'Patient privacy', difficulty: 'Intermediate', question: 'A colleague asks about a patient who is not in their care. What is the appropriate response?', options: ['Share details in a public area', 'Access the record out of curiosity', 'Protect confidentiality and follow authorized access rules', 'Send the record to a personal email'], correct: 2, explanation: 'Patient information should only be accessed or shared for authorized care or duties.' },
  { id: 'edu-1', category: 'Education and Teaching', topic: 'Formative assessment', difficulty: 'Beginner', question: 'What is the main purpose of a formative assessment?', options: ['Support learning with feedback during instruction', 'Rank learners publicly', 'Replace all instruction', 'Assign a final credential only'], correct: 0, explanation: 'Formative checks help educators and learners adjust while learning is ongoing.' },
  { id: 'edu-2', category: 'Education and Teaching', topic: 'Scaffolding', difficulty: 'Intermediate', question: 'What does instructional scaffolding generally do?', options: ['Provide temporary support that can be reduced as learners gain independence', 'Complete the work for the learner', 'Avoid checking learner understanding', 'Keep every task at the same difficulty'], correct: 0, explanation: 'Scaffolds support progress and can be faded as learners become more capable.' },
  { id: 'hospitality-1', category: 'Hospitality and Tourism', topic: 'Service recovery', difficulty: 'Beginner', question: 'A guest reports a problem with a booking. What is a strong first response?', options: ['Listen, acknowledge the issue, and confirm the details', 'Blame another department', 'Dismiss the concern', 'Promise an outcome before checking options'], correct: 0, explanation: 'Listening and confirming facts helps identify an appropriate next step.' },
  { id: 'hospitality-2', category: 'Hospitality and Tourism', topic: 'Guest information', difficulty: 'Intermediate', question: 'How should staff handle a guest’s personal information?', options: ['Share it with other guests', 'Use and disclose it only for authorized service purposes', 'Post it in a staff group chat', 'Keep copies on a personal device'], correct: 1, explanation: 'Guest data should be protected and handled under applicable policy and privacy rules.' },
  { id: 'media-1', category: 'Media and Communication', topic: 'Source verification', difficulty: 'Beginner', question: 'Before publishing a factual claim, what is a responsible step?', options: ['Repeat the most popular post', 'Verify the claim against reliable sources', 'Remove all context', 'Assume a screenshot proves it'], correct: 1, explanation: 'Independent source checks help reduce the risk of publishing inaccurate information.' },
  { id: 'media-2', category: 'Media and Communication', topic: 'Audience messaging', difficulty: 'Intermediate', question: 'A public notice must be understood by many audiences. Which approach is best?', options: ['Use clear language and include essential actions', 'Use unexplained jargon', 'Hide the main point at the end', 'Use different facts for each audience'], correct: 0, explanation: 'Clear, consistent wording helps different audiences understand the same information.' },
  { id: 'engineering-1', category: 'Engineering and Architecture', topic: 'Scale drawings', difficulty: 'Beginner', question: 'On a drawing at 1:100 scale, what real length does a 2 cm line represent?', options: ['2 cm', '20 cm', '2 m', '20 m'], correct: 2, explanation: 'At 1:100, 2 cm on the drawing represents 200 cm, or 2 m.' },
  { id: 'engineering-2', category: 'Engineering and Architecture', topic: 'Safety review', difficulty: 'Intermediate', question: 'A design review finds an unmitigated safety hazard. What is the best next step?', options: ['Document and assess the risk, then revise or control the design before release', 'Ignore it if the design looks finished', 'Remove the review notes', 'Ask users to accept the hazard'], correct: 0, explanation: 'Hazards should be assessed and addressed through the applicable safety process.' },
  { id: 'agri-1', category: 'Agriculture and Environment', topic: 'Soil conservation', difficulty: 'Beginner', question: 'Which practice can help reduce soil erosion on sloped farmland?', options: ['Contour planting', 'Removing all ground cover', 'Plowing straight downhill', 'Leaving soil exposed before heavy rain'], correct: 0, explanation: 'Contour planting follows the land’s elevation and can slow runoff.' },
  { id: 'agri-2', category: 'Agriculture and Environment', topic: 'Crop rotation', difficulty: 'Intermediate', question: 'Why can rotating crops from different plant families benefit a field?', options: ['It can interrupt some pest cycles and diversify soil demands', 'It guarantees no weeds', 'It removes the need to monitor soil', 'It makes every crop need identical nutrients'], correct: 0, explanation: 'Rotation can help manage pests and vary nutrient use; results depend on the crops and site.' },
  { id: 'trade-1', category: 'Skilled Trades', topic: 'Electrical safety', difficulty: 'Beginner', question: 'Before servicing electrical equipment, which principle is most important?', options: ['Follow the approved isolation and verification procedure', 'Assume a switch is enough', 'Touch conductors to check for power', 'Work faster to reduce exposure'], correct: 0, explanation: 'Follow applicable lockout, isolation, and test procedures; qualified supervision may be required.' },
  { id: 'trade-2', category: 'Skilled Trades', topic: 'Measurement', difficulty: 'Intermediate', question: 'A board measures 1.25 m. How many millimetres is that?', options: ['125 mm', '1,025 mm', '1,250 mm', '12,500 mm'], correct: 2, explanation: 'One metre is 1,000 millimetres, so 1.25 m is 1,250 mm.' },
  { id: 'design-1', category: 'Design and Creative Arts', topic: 'Visual hierarchy', difficulty: 'Beginner', question: 'What does visual hierarchy help a viewer do?', options: ['Notice information in an intended order', 'Ignore all headings', 'Make every element equally prominent', 'Avoid reading the content'], correct: 0, explanation: 'Hierarchy uses visual emphasis to guide attention through content.' },
  { id: 'design-2', category: 'Design and Creative Arts', topic: 'User feedback', difficulty: 'Intermediate', question: 'What is a useful way to learn whether a prototype is understandable?', options: ['Observe representative users attempting relevant tasks', 'Ask only its designer', 'Assume a polished visual proves usability', 'Hide the prototype from users'], correct: 0, explanation: 'Task-based observation reveals where users succeed or encounter friction.' },
  { id: 'gk-1', category: 'General Knowledge', topic: 'Astronomy', difficulty: 'Beginner', question: 'Which planet is the largest in our solar system?', options: ['Earth', 'Jupiter', 'Mars', 'Venus'], correct: 1, explanation: 'Jupiter is the largest planet in our solar system by diameter and mass.' },
  { id: 'gk-2', category: 'General Knowledge', topic: 'International organizations', difficulty: 'Intermediate', question: 'In which year did the World Health Organization begin its work?', options: ['1918', '1948', '1965', '2001'], correct: 1, explanation: 'The World Health Organization was established in 1948.' },
  { id: 'gk-3', category: 'General Knowledge', topic: 'Geography', difficulty: 'Advanced', question: 'Which strait separates the European and Asian parts of Istanbul?', options: ['Strait of Gibraltar', 'Bering Strait', 'Bosphorus', 'Dardanelles'], correct: 2, explanation: 'The Bosphorus runs through Istanbul and connects the Black Sea with the Sea of Marmara.' },
  { id: 'verbal-1', category: 'Verbal Ability', topic: 'Vocabulary', difficulty: 'Beginner', question: 'Which word is closest in meaning to “concise”?', options: ['Brief', 'Unclear', 'Lengthy', 'Unrelated'], correct: 0, explanation: 'Concise means expressing information clearly in few words.' },
  { id: 'verbal-2', category: 'Verbal Ability', topic: 'Sentence completion', difficulty: 'Intermediate', question: 'Choose the best connector: “The sample was small; ___, the findings should be interpreted cautiously.”', options: ['therefore', 'meanwhile', 'for example', 'similarly'], correct: 0, explanation: '“Therefore” signals a consequence of the small sample.' },
  { id: 'verbal-3', category: 'Verbal Ability', topic: 'Reading comprehension', difficulty: 'Advanced', question: 'A report says a result is “consistent with” a hypothesis. What does that wording establish?', options: ['The hypothesis has been proven beyond doubt', 'The result agrees with the hypothesis but does not prove it alone', 'The result is unrelated to the hypothesis', 'The study needs no further evidence'], correct: 1, explanation: 'Consistency supports compatibility but is not the same as proof.' },
];

const assessmentDomains = {
  'Web Development': ['Technology and IT'],
  JavaScript: ['Technology and IT'],
  Python: ['Technology and IT', 'Science and Research'],
  'Coding Challenges': ['Technology and IT'],
  Debugging: ['Technology and IT', 'Engineering and Architecture'],
  'Accounting and Finance': ['Commerce and Finance'],
  Communication: ['Arts and Humanities', 'Healthcare', 'Business and Management', 'Education and Teaching', 'Hospitality and Tourism', 'Media and Communication'],
  'English Language': ['Arts and Humanities', 'Education and Teaching', 'Media and Communication'],
  'Verbal Ability': ['Arts and Humanities', 'Education and Teaching', 'Media and Communication'],
  'General Knowledge': [],
  'Numerical Aptitude': ['Commerce and Finance', 'Science and Research', 'Engineering and Architecture', 'Agriculture and Environment', 'Skilled Trades'],
  'Creative Thinking': ['Arts and Humanities', 'Design and Creative Arts', 'Business and Management'],
  'Management Essentials': ['Commerce and Finance', 'Business and Management', 'Hospitality and Tourism'],
  'Science and Research': ['Science and Research', 'Healthcare', 'Agriculture and Environment'],
  'Healthcare Foundations': ['Healthcare'],
  'Education and Teaching': ['Education and Teaching'],
  'Hospitality and Tourism': ['Hospitality and Tourism'],
  'Media and Communication': ['Media and Communication'],
  'Engineering and Architecture': ['Engineering and Architecture'],
  'Agriculture and Environment': ['Agriculture and Environment'],
  'Skilled Trades': ['Skilled Trades'],
  'Design and Creative Arts': ['Design and Creative Arts'],
  Aptitude: ['Commerce and Finance', 'Business and Management', 'Science and Research', 'Engineering and Architecture'],
  'Logical Reasoning': ['Technology and IT', 'Commerce and Finance', 'Science and Research', 'Business and Management'],
};

const interviewQuestions = {
  'Frontend Developer': [
    'How do you make a web interface accessible to keyboard and screen-reader users?',
    'Describe how you would diagnose a slow React page.',
    'How do you decide what should be local state versus shared state?',
  ],
  'Backend Developer': [
    'How would you design a secure, paginated API endpoint?',
    'How do you investigate a slow database query?',
    'Describe how you handle retries and idempotency in a service.',
  ],
  'Full Stack Developer': [
    'How do you trace a user-facing issue across frontend and backend?',
    'How would you design an authentication flow for a web application?',
    'Describe a trade-off you would consider when shipping a full-stack feature.',
  ],
  'Data Analyst': [
    'How do you validate source data before reporting a metric?',
    'How would you explain an unexpected change in a dashboard?',
    'Describe how you choose an appropriate visualization for a dataset.',
  ],
  'AI/ML Engineer': [
    'How would you evaluate a model when false positives have a high cost?',
    'What checks would you add to a machine-learning data pipeline?',
    'How would you monitor a model for data drift after deployment?',
  ],
};

const getInterviewQuestionSet = (role) => {
  if (Object.prototype.hasOwnProperty.call(interviewQuestions, role)) return interviewQuestions[role];
  return [
    `What would you clarify before starting a typical ${role} assignment?`,
    `How would you check the quality and professional standards of your work as a ${role}?`,
    'How would you communicate a challenge or recommendation to a relevant stakeholder?',
  ];
};

const courseResources = {
  HTML: 'https://developer.mozilla.org/en-US/docs/Learn/HTML',
  CSS: 'https://developer.mozilla.org/en-US/docs/Learn/CSS',
  JavaScript: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide',
  'React.js': 'https://react.dev/learn',
  'Node.js': 'https://nodejs.org/en/learn',
  MongoDB: 'https://www.mongodb.com/docs/manual/',
  Python: 'https://docs.python.org/3/tutorial/',
  SQL: 'https://www.postgresql.org/docs/current/tutorial.html',
  Git: 'https://git-scm.com/book/en/v2',
  'Machine Learning': 'https://scikit-learn.org/stable/user_guide.html',
  'Data Analysis': 'https://pandas.pydata.org/docs/getting_started/index.html',
  Figma: 'https://help.figma.com/',
  'Responsive Web Design': 'https://web.dev/learn/design/',
  Express: 'https://expressjs.com/en/guide/routing.html',
  'REST API': 'https://developer.mozilla.org/en-US/docs/Glossary/REST',
  API: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides',
  Excel: 'https://support.microsoft.com/excel',
  'Power BI': 'https://learn.microsoft.com/power-bi/',
  Networking: 'https://skillsforall.com/course/networking-basics',
  Linux: 'https://linuxjourney.com/',
  Cybersecurity: 'https://www.cisa.gov/resources-tools/resources/cybersecurity-best-practices',
  'Security Operations': 'https://www.cisa.gov/resources-tools',
  'C Programming': 'https://en.cppreference.com/w/c/language',
  'Problem Solving': 'https://www.hackerrank.com/domains/algorithms',
  Communication: 'https://www.toastmasters.org/resources',
  'Cloud Computing': 'https://learn.microsoft.com/training/azure/',
  'Game Development': 'https://learn.unity.com/',
};

const advancedSkillMap = {
  'Frontend Developer': ['Frontend testing'],
  'Backend Developer': ['API security'],
  'Full Stack Developer': ['Deployment and monitoring'],
  'Data Analyst': ['Data storytelling'],
  'AI/ML Engineer': ['Model deployment'],
  'Python Developer': ['Python testing'],
  'Software Developer': ['System design'],
  'UX/UI Designer': ['Design systems'],
  'Cybersecurity Analyst': ['Incident response'],
};

const getUserSkills = async (userId) => {
  if (useMemoryStore()) {
    return inMemoryStore.skills.filter((skill) => String(skill.userId) === userId).map((skill) => skill.name);
  }
  return (await Skill.find({ userId }).select('name')).map((skill) => skill.name);
};

const getUserProfileData = async (userId) => {
  if (useMemoryStore()) {
    const user = inMemoryStore.users.find((item) => String(item.id) === userId);
    return {
      name: user?.name || 'Student',
      interests: user?.interests || [],
      careerDomains: user?.careerDomains || [],
      experienceLevel: user?.experienceLevel || '',
      desiredSkills: user?.desiredSkills || [],
      preferredCareer: user?.preferredCareer || '',
      careerGoals: user?.careerGoals || [],
      educationBackground: user?.educationBackground || '',
      currentCourse: user?.currentCourse || '',
      dailyLearningTime: user?.dailyLearningTime || '',
      learningPreferences: user?.learningPreferences || [],
      skills: await getUserSkills(userId),
    };
  }
  const [user, skills] = await Promise.all([
    User.findById(userId).select('name interests careerDomains experienceLevel desiredSkills preferredCareer careerGoals educationBackground currentCourse dailyLearningTime learningPreferences'),
    Skill.find({ userId }).select('name'),
  ]);
  return {
    name: user?.name || 'Student',
    interests: user?.interests || [],
    careerDomains: user?.careerDomains || [],
    experienceLevel: user?.experienceLevel || '',
    desiredSkills: user?.desiredSkills || [],
    preferredCareer: user?.preferredCareer || '',
    careerGoals: user?.careerGoals || [],
    educationBackground: user?.educationBackground || '',
    currentCourse: user?.currentCourse || '',
    dailyLearningTime: user?.dailyLearningTime || '',
    learningPreferences: user?.learningPreferences || [],
    skills: skills.map((skill) => skill.name),
  };
};

const createQuizSession = async ({ userId, category, difficulty, source, questionType, timed, questions: quizQuestions }) => {
  const session = {
    quizId: randomUUID(),
    userId,
    category,
    difficulty,
    source,
    questionType,
    timed,
    durationSeconds: timed ? quizQuestions.length * 30 : 0,
    questions: quizQuestions,
    expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
    submittedAt: null,
  };
  if (useMemoryStore()) {
    inMemoryStore.quizSessions = inMemoryStore.quizSessions.filter((item) => item.expiresAt > new Date());
    inMemoryStore.quizSessions.push(session);
    return session;
  }
  const saved = await QuizSession.create(session);
  return { ...session, quizId: saved.quizId };
};

const publicQuizQuestion = ({ id, question, options, topic, difficulty, language }) => ({
  id,
  question,
  options,
  topic,
  difficulty,
  language: language || '',
});

export const getTechnicalQuestions = async (req, res) => {
  const category = String(req.query.category || '').trim();
  const difficulty = String(req.query.difficulty || '').trim();
  const language = String(req.query.language || '');
  const requestedCount = Number(req.query.count || 10);
  const timed = req.query.timed !== 'false';
  const difficultyRank = { Beginner: 1, Intermediate: 2, Advanced: 3 };
  if (!category || !difficulty || !Number.isInteger(requestedCount) || requestedCount < 1 || requestedCount > 10
    || !difficultyRank[difficulty] || (req.query.timed !== undefined && !['true', 'false'].includes(req.query.timed))
    || (category === 'Coding Challenges' && !['JavaScript', 'Python', 'C Programming'].includes(language))) {
    return res.status(400).json({ message: 'Choose a test category, difficulty, and a question count from 1 to 10.' });
  }
  const selected = questions.filter((question) => question.category === category
    && difficultyRank[question.difficulty] <= difficultyRank[difficulty]
    && (category !== 'Coding Challenges' || question.language === language));
  if (selected.length < requestedCount) {
    return res.status(400).json({ message: `Only ${selected.length} questions are available for this selection. Reduce the question count or use the AI quiz generator.` });
  }
  const shuffled = [...selected];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(index + 1);
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  const testQuestions = shuffled.slice(0, requestedCount);
  const session = await createQuizSession({
    userId: userIdOf(req),
    category,
    difficulty,
    source: 'question-bank',
    questionType: 'mixed',
    timed,
    questions: testQuestions,
  });
  return res.json({
    sessionId: session.quizId,
    category,
    difficulty,
    language: category === 'Coding Challenges' ? language : '',
    source: 'question-bank',
    timed,
    durationSeconds: session.durationSeconds,
    questions: testQuestions.map(publicQuizQuestion),
  });
};

export const getAssessmentCategories = async (req, res) => {
  const userId = userIdOf(req);
  const profile = await getUserProfileData(userId);
  const preferredDomain = findCareer(profile.preferredCareer)?.domain;
  const profileDomains = new Set([...(profile.careerDomains || []), preferredDomain].filter(Boolean));
  const sharedCategories = new Set(['Communication', 'English Language', 'Verbal Ability', 'General Knowledge', 'Numerical Aptitude', 'Creative Thinking', 'Logical Reasoning']);
  const availableCategories = [...new Set(questions.map((question) => question.category))];
  const priorAssessments = useMemoryStore()
    ? inMemoryStore.assessments.filter((item) => String(item.userId) === userId && item.assessmentType === 'technical-test')
    : await Assessment.find({ userId, assessmentType: 'technical-test' }).select('category matchScore weakTopics');
  const profileTerms = [
    ...(profile.interests || []),
    ...(profile.careerGoals || []),
    ...(profile.desiredSkills || []),
    ...(profile.skills || []),
    profile.preferredCareer,
    profile.educationBackground,
    profile.currentCourse,
  ].filter(Boolean).join(' ').toLowerCase().split(/[^a-z0-9]+/).filter((term) => term.length >= 3);
  const educationTerms = `${profile.educationBackground || ''} ${profile.currentCourse || ''}`.toLowerCase();
  const educationCategoryTerms = {
    'Accounting and Finance': ['commerce', 'accounting', 'finance', 'economics', 'business'],
    'Numerical Aptitude': ['mathematics', 'math', 'commerce', 'engineering', 'science'],
    'Science and Research': ['science', 'biology', 'chemistry', 'physics', 'research'],
    'Healthcare Foundations': ['health', 'medical', 'nursing', 'biology'],
    'Education and Teaching': ['education', 'teaching', 'school', 'teacher'],
    'English Language': ['english', 'language', 'literature', 'humanities'],
    'Verbal Ability': ['english', 'language', 'literature', 'humanities'],
    'Engineering and Architecture': ['engineering', 'architecture', 'technology'],
    'Agriculture and Environment': ['agriculture', 'environment', 'farming'],
    'Skilled Trades': ['trade', 'vocational', 'technical', 'electrical', 'mechanical'],
    'Management Essentials': ['management', 'business', 'hospitality'],
    'Design and Creative Arts': ['design', 'art', 'creative', 'media'],
  };
  const hasProfileSignals = profileTerms.length > 0 || profileDomains.size > 0 || educationTerms.trim().length > 0;
  const categories = availableCategories.map((name) => {
    const domains = assessmentDomains[name] || [];
    const categoryQuestions = questions.filter((question) => question.category === name);
    const matchingDomains = domains.filter((domain) => profileDomains.has(domain));
    const categoryText = `${name} ${domains.join(' ')} ${categoryQuestions.map((question) => question.topic).join(' ')}`.toLowerCase();
    const profileMatches = profileTerms.filter((term) => categoryText.includes(term));
    const educationMatches = [...profileDomains].some((domain) => educationTerms.includes(domain.toLowerCase()))
      || (educationCategoryTerms[name] || []).some((term) => educationTerms.includes(term));
    const attempts = priorAssessments.filter((assessment) => assessment.category === name);
    const averageScore = attempts.length
      ? attempts.reduce((total, assessment) => total + (Number(assessment.matchScore) || 0), 0) / attempts.length
      : null;
    const reasons = [];
    if (matchingDomains.length) reasons.push(`Matches your ${matchingDomains[0]} career domain`);
    if (profileMatches.length) reasons.push(`Connects to your saved ${profileMatches[0]} interests or skills`);
    if (educationMatches) reasons.push('Fits your education background');
    if (averageScore !== null && averageScore < 70) reasons.push('A useful area to strengthen from your previous results');
    if (averageScore !== null && averageScore >= 70) reasons.push('Build on your previous results in this area');
    const score = (matchingDomains.length ? 40 : 0)
      + Math.min(profileMatches.length * 8, 24)
      + (educationMatches ? 10 : 0)
      + (averageScore !== null ? averageScore < 70 ? 18 : 6 : 0);
    const recommended = score > 0 || (!hasProfileSignals && sharedCategories.has(name));
    const maxQuestionCounts = Object.fromEntries(Object.entries({ Beginner: 1, Intermediate: 2, Advanced: 3 }).map(([level, rank]) => [
      level,
      categoryQuestions.filter((question) => ({ Beginner: 1, Intermediate: 2, Advanced: 3 })[question.difficulty] <= rank).length,
    ]));
    return {
      name,
      domains,
      recommended,
      recommendationReason: reasons.join(' · ') || (recommended ? 'Useful across career domains' : ''),
      maxQuestionCounts,
      previousAttempts: attempts.length,
      previousAverageScore: averageScore === null ? null : Math.round(averageScore),
    };
  }).sort((left, right) => Number(right.recommended) - Number(left.recommended)
    || (right.previousAttempts ? 1 : 0) - (left.previousAttempts ? 1 : 0)
    || left.name.localeCompare(right.name));
  return res.json({
    categories,
    recommendedCategories: categories.filter((category) => category.recommended).map((category) => category.name),
    profileDomains: [...profileDomains],
  });
};

export const generateAssessmentQuiz = async (req, res) => {
  const {
    topic,
    difficulty = 'Beginner',
    count = 5,
    questionType = 'mixed',
    timed = true,
  } = req.body || {};
  const questionTypes = ['mixed', 'conceptual', 'scenario', 'problem-solving'];
  if (typeof topic !== 'string' || topic.trim().length < 2 || topic.trim().length > 120
    || !['Beginner', 'Intermediate', 'Advanced'].includes(difficulty)
    || !Number.isInteger(count) || count < 1 || count > 20
    || !questionTypes.includes(questionType) || typeof timed !== 'boolean') {
    return res.status(400).json({ message: 'Provide a topic (2 to 120 characters), supported difficulty and question style, 1 to 20 questions, and a timed preference.' });
  }
  if (!isGeminiConfigured()) {
    return res.status(503).json({ message: 'AI quiz generation is unavailable. Configure GEMINI_API_KEY on the backend to enable it.' });
  }

  const profile = await getUserProfileData(userIdOf(req));
  let generated;
  try {
    generated = await generateQuizWithGemini({
      topic: topic.trim(),
      count,
      difficulty,
      questionType,
      profile: {
        educationBackground: profile.educationBackground,
        currentCourse: profile.currentCourse,
        interests: profile.interests,
        careerDomains: profile.careerDomains,
        careerGoals: profile.careerGoals,
        preferredCareer: profile.preferredCareer,
        skills: profile.skills,
        desiredSkills: profile.desiredSkills,
      },
    });
  } catch (error) {
    console.error('Gemini quiz generation failed:', error.message);
    return res.status(502).json({ message: 'The AI provider could not generate a quiz. Please try again later.' });
  }
  if (!generated) {
    return res.status(503).json({ message: 'AI quiz generation is unavailable. Configure GEMINI_API_KEY on the backend to enable it.' });
  }

  let generatedQuestions;
  try {
    generatedQuestions = validateGeneratedQuestions(generated, { topic: topic.trim(), difficulty, count });
  } catch (error) {
    console.error('Gemini returned an invalid assessment quiz:', error.message);
    return res.status(502).json({ message: 'The AI provider returned questions that did not pass validation. Please try again.' });
  }
  const session = await createQuizSession({
    userId: userIdOf(req),
    category: topic.trim(),
    difficulty,
    source: 'ai-generated',
    questionType,
    timed,
    questions: generatedQuestions,
  });
  return res.status(201).json({
    sessionId: session.quizId,
    category: topic.trim(),
    difficulty,
    source: 'ai-generated',
    questionType,
    timed,
    durationSeconds: session.durationSeconds,
    questions: generatedQuestions.map(publicQuizQuestion),
  });
};

export const submitTechnicalTest = async (req, res) => {
  const {
    sessionId,
    category,
    answers,
    questionIds,
    difficulty = 'Advanced',
    language = '',
    timeTakenSeconds = 0,
  } = req.body || {};
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)
    || !Number.isInteger(timeTakenSeconds) || timeTakenSeconds < 0 || timeTakenSeconds > 3600) {
    return res.status(400).json({ message: 'Provide a valid answer object and elapsed time.' });
  }

  const userId = userIdOf(req);
  let quiz;
  if (sessionId !== undefined) {
    if (typeof sessionId !== 'string' || sessionId.length > 60) {
      return res.status(400).json({ message: 'A valid quiz session is required.' });
    }
    if (useMemoryStore()) {
      quiz = inMemoryStore.quizSessions.find((item) => item.quizId === sessionId && String(item.userId) === userId);
      if (!quiz) return res.status(404).json({ message: 'Quiz session not found.' });
      if (quiz.expiresAt <= new Date()) return res.status(410).json({ message: 'This quiz has expired. Start a new assessment.' });
      if (quiz.submittedAt) return res.status(409).json({ message: 'This quiz has already been submitted.' });
      if (quiz.timed && timeTakenSeconds > quiz.durationSeconds) return res.status(400).json({ message: 'Elapsed time cannot exceed the quiz duration.' });
    } else {
      const existing = await QuizSession.findOne({ quizId: sessionId, userId });
      if (!existing) return res.status(404).json({ message: 'Quiz session not found.' });
      if (existing.expiresAt <= new Date()) return res.status(410).json({ message: 'This quiz has expired. Start a new assessment.' });
      if (existing.submittedAt) return res.status(409).json({ message: 'This quiz has already been submitted.' });
      if (existing.timed && timeTakenSeconds > existing.durationSeconds) return res.status(400).json({ message: 'Elapsed time cannot exceed the quiz duration.' });
      quiz = existing;
    }
  } else {
    const difficultyRank = { Beginner: 1, Intermediate: 2, Advanced: 3 };
    const supportedLanguages = ['JavaScript', 'Python', 'C Programming'];
    if (typeof category !== 'string' || !questions.some((question) => question.category === category)
      || !difficultyRank[difficulty]
      || (language !== '' && !supportedLanguages.includes(language))
      || (questionIds !== undefined && (!Array.isArray(questionIds) || questionIds.length < 1 || questionIds.length > 10
        || questionIds.some((questionId) => typeof questionId !== 'string')
        || new Set(questionIds).size !== questionIds.length))) {
      return res.status(400).json({ message: 'A supported test category and answer object are required.' });
    }
    const requestedIds = questionIds ? new Set(questionIds) : null;
    const selectedQuestions = questions.filter((question) => question.category === category
      && difficultyRank[question.difficulty] <= difficultyRank[difficulty]
      && (category !== 'Coding Challenges' || question.language === language)
      && (!requestedIds || requestedIds.has(question.id)));
    if (!selectedQuestions.length || (requestedIds && selectedQuestions.length !== requestedIds.size)) {
      return res.status(400).json({ message: 'The submitted questions do not match a supported test.' });
    }
    quiz = {
      userId,
      category,
      difficulty,
      source: 'question-bank',
      questionType: 'mixed',
      timed: true,
      questions: selectedQuestions,
    };
  }

  let evaluation;
  try {
    evaluation = evaluateAssessment({
      questions: quiz.questions,
      answers,
      timeTakenSeconds,
    });
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
  if (sessionId !== undefined) {
    if (useMemoryStore()) {
      if (quiz.submittedAt) return res.status(409).json({ message: 'This quiz has already been submitted.' });
      quiz.submittedAt = new Date();
    } else {
      quiz = await QuizSession.findOneAndUpdate(
        { quizId: sessionId, userId, submittedAt: null, expiresAt: { $gt: new Date() } },
        { $set: { submittedAt: new Date() } },
        { new: true }
      );
      if (!quiz) return res.status(409).json({ message: 'This quiz has already been submitted or expired.' });
    }
  }
  const assessmentLanguage = quiz.category === 'Coding Challenges' ? language : ['JavaScript', 'Python'].includes(quiz.category) ? quiz.category : '';
  const assessment = {
    userId,
    assessmentType: 'technical-test',
    category: quiz.category,
    difficulty: quiz.difficulty,
    language: assessmentLanguage,
    source: quiz.source,
    questionType: quiz.questionType,
    timed: quiz.timed,
    timeTakenSeconds,
    totalQuestions: evaluation.totalQuestions,
    totalMarks: evaluation.totalMarks,
    correctCount: evaluation.correctCount,
    incorrectCount: evaluation.incorrectCount,
    unansweredCount: evaluation.unansweredCount,
    performanceLevel: evaluation.performanceLevel,
    strongTopics: evaluation.strongTopics,
    weakTopics: evaluation.weakTopics,
    learningSuggestions: evaluation.learningSuggestions,
    nextStep: evaluation.nextStep,
    answers: evaluation.details,
    matchScore: evaluation.matchScore,
    assessedAt: new Date(),
  };

  if (useMemoryStore()) {
    assessment.id = createId('assessment');
    inMemoryStore.assessments.unshift(assessment);
    return res.status(201).json({ assessment });
  }
  const saved = await Assessment.create(assessment);
  return res.status(201).json({ assessment: saved });
};

export const getAssessmentHistory = async (req, res) => {
  const userId = userIdOf(req);
  const assessments = useMemoryStore()
    ? inMemoryStore.assessments.filter((item) => String(item.userId) === userId && item.assessmentType === 'technical-test')
      .sort((a, b) => new Date(b.assessedAt) - new Date(a.assessedAt))
    : await Assessment.find({ userId, assessmentType: 'technical-test' }).sort({ assessedAt: -1 });
  const analytics = buildAssessmentAnalytics(assessments);
  return res.json({ assessments: assessments.slice(0, 50), analytics });
};

export const getCertificates = async (req, res) => {
  const userId = userIdOf(req);
  const certificates = useMemoryStore()
    ? inMemoryStore.certificates.filter((item) => String(item.userId) === userId)
      .sort((a, b) => new Date(b.issuedAt) - new Date(a.issuedAt))
    : await Certificate.find({ userId }).sort({ issuedAt: -1 });
  return res.json({ certificates });
};

export const issueCertificate = async (req, res) => {
  const assessmentId = req.body?.assessmentId;
  if (typeof assessmentId !== 'string' || !assessmentId.trim() || assessmentId.length > 100) {
    return res.status(400).json({ message: 'A valid assessment ID is required.' });
  }

  const userId = userIdOf(req);
  let assessment;
  let recipientName;
  if (useMemoryStore()) {
    assessment = inMemoryStore.assessments.find((item) => item.id === assessmentId && String(item.userId) === userId);
    recipientName = inMemoryStore.users.find((item) => item.id === userId)?.name;
  } else {
    if (!mongoose.Types.ObjectId.isValid(assessmentId)) {
      return res.status(404).json({ message: 'A passing assessment was not found for this account.' });
    }
    [assessment, recipientName] = await Promise.all([
      Assessment.findOne({ _id: assessmentId, userId }),
      User.findById(userId).select('name').then((user) => user?.name),
    ]);
  }

  if (!assessment || assessment.assessmentType !== 'technical-test') {
    return res.status(404).json({ message: 'A passing assessment was not found for this account.' });
  }
  if (assessment.matchScore < 80) {
    return res.status(422).json({ message: 'A score of at least 80% is required to earn this certificate.' });
  }
  if (!recipientName) return res.status(404).json({ message: 'Student profile not found.' });

  const assessmentKey = String(assessment.id || assessment._id);
  let certificate;
  if (useMemoryStore()) {
    certificate = inMemoryStore.certificates.find((item) => String(item.userId) === userId && item.assessmentId === assessmentKey);
    if (!certificate) {
      certificate = {
        id: createId('certificate'),
        userId,
        assessmentId: assessmentKey,
        credentialId: randomUUID(),
        recipientName,
        category: assessment.category,
        difficulty: assessment.difficulty,
        score: assessment.matchScore,
        issuedAt: new Date(),
      };
      inMemoryStore.certificates.push(certificate);
    }
  } else {
    certificate = await Certificate.findOneAndUpdate(
      { userId, assessmentId: assessmentKey },
      {
        $setOnInsert: {
          credentialId: randomUUID(),
          recipientName,
          category: assessment.category,
          difficulty: assessment.difficulty,
          score: assessment.matchScore,
          issuedAt: new Date(),
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
  }
  return res.status(201).json({ certificate });
};

export const verifyCertificate = async (req, res) => {
  const { credentialId } = req.params;
  const certificate = useMemoryStore()
    ? inMemoryStore.certificates.find((item) => item.credentialId === credentialId)
    : await Certificate.findOne({ credentialId });
  if (!certificate) return res.status(404).json({ message: 'Certificate not found.' });
  return res.json({
    certificate: {
      credentialId: certificate.credentialId,
      recipientName: certificate.recipientName,
      category: certificate.category,
      difficulty: certificate.difficulty,
      score: certificate.score,
      issuedAt: certificate.issuedAt,
    },
  });
};

export const getSavedRecommendations = async (req, res) => {
  const userId = userIdOf(req);
  const recommendations = useMemoryStore()
    ? inMemoryStore.recommendations.filter((item) => String(item.userId) === userId)
      .sort((a, b) => b.matchScore - a.matchScore)
    : await Recommendation.find({ userId }).sort({ matchScore: -1 }).limit(50);
  return res.json({ recommendations });
};

export const saveCareerRecommendation = async (req, res) => {
  const career = req.body?.career;
  const careerData = findCareer(career);
  if (!careerData) return res.status(400).json({ message: 'Choose a supported career path.' });
  const userId = userIdOf(req);
  const skills = await getUserSkills(userId);
  const skillSet = new Set(skills.map((skill) => skill.toLowerCase()));
  const matchingSkills = careerData.requiredSkills.filter((skill) => skillSet.has(skill.toLowerCase()));
  const missingSkills = careerData.requiredSkills.filter((skill) => !skillSet.has(skill.toLowerCase()));
  const recommendation = {
    userId,
    recommendedCareer: careerData.title,
    matchingSkills,
    missingSkills,
    learningSuggestions: missingSkills.slice(0, 3),
    matchScore: Math.round((matchingSkills.length / careerData.requiredSkills.length) * 100),
  };
  if (useMemoryStore()) {
    const saved = { id: createId('recommendation'), ...recommendation, savedAt: new Date() };
    inMemoryStore.recommendations.unshift(saved);
    return res.status(201).json({ recommendation: saved });
  }
  const saved = await Recommendation.create(recommendation);
  return res.status(201).json({ recommendation: saved });
};

export const getJobRecommendations = async (req, res) => {
  const userId = userIdOf(req);
  const profile = await getUserProfileData(userId);
  const skills = profile.skills;
  const normalizedSkills = new Set(skills.map((skill) => skill.toLowerCase()));
  const jobs = careerCatalog.map((career) => {
    const matchingSkills = career.requiredSkills.filter((skill) => normalizedSkills.has(skill.toLowerCase()));
    const missingSkills = career.requiredSkills.filter((skill) => !normalizedSkills.has(skill.toLowerCase()));
    return {
      role: career.title,
      description: career.description,
      requiredSkills: career.requiredSkills,
      matchingSkills,
      missingSkills,
      matchScore: Math.round((matchingSkills.length / career.requiredSkills.length) * 100),
      preferredCareer: findCareer(profile.preferredCareer)?.title === career.title,
      listingType: 'role-profile',
    };
  }).sort((a, b) => b.matchScore - a.matchScore || Number(b.preferredCareer) - Number(a.preferredCareer));
  return res.json({ jobs, source: 'curated-role-profiles', liveListings: false });
};

export const getLearningRoadmap = async (req, res) => {
  const userId = userIdOf(req);
  const profile = await getUserProfileData(userId);
  const requestedCareer = String(req.query.career || profile.preferredCareer || '').trim();
  if (requestedCareer && (requestedCareer.length < 2 || requestedCareer.length > 100)) {
    return res.status(400).json({ message: 'Provide a career between 2 and 100 characters.' });
  }
  const careerData = findCareer(requestedCareer);
  const career = careerData?.title || requestedCareer
    || (profile.careerDomains[0] ? `${profile.careerDomains[0]} learning path` : 'Personal skill development');
  const careerDomain = careerData?.domain || profile.careerDomains[0] || '';
  const normalizedSkills = new Set(profile.skills.map((skill) => skill.toLowerCase()));
  const requiredSkills = careerData?.requiredSkills || [];
  const requiredSkillGaps = requiredSkills.filter((skill) => !normalizedSkills.has(skill.toLowerCase()));
  const latestAssessment = useMemoryStore()
    ? inMemoryStore.assessments
      .filter((item) => String(item.userId) === userId && item.assessmentType === 'technical-test')
      .sort((left, right) => new Date(right.assessedAt) - new Date(left.assessedAt))[0]
    : await Assessment.findOne({ userId, assessmentType: 'technical-test' }).sort({ assessedAt: -1 }).select('weakTopics assessedAt');
  const assessmentFocusAreas = latestAssessment?.weakTopics || [];
  const advanced = careerData ? advancedSkillMap[career] || [] : [];
  const targetSkills = [...new Map([
    ...(profile.desiredSkills || []),
    ...requiredSkills,
    ...advanced,
    ...assessmentFocusAreas,
  ].filter((skill) => !normalizedSkills.has(skill.toLowerCase()))
    .map((skill) => [skill.toLowerCase(), skill])).values()];
  const experienceDistributions = {
    Beginner: [0.5, 0.3],
    Intermediate: [0.3, 0.45],
    Advanced: [0.15, 0.35],
  };
  const [beginnerShare, intermediateShare] = experienceDistributions[profile.experienceLevel] || experienceDistributions.Beginner;
  const beginnerEnd = Math.ceil(targetSkills.length * beginnerShare);
  const intermediateEnd = Math.ceil(targetSkills.length * (beginnerShare + intermediateShare));
  const roadmapCopyByDomain = {
    'Technology and IT': (skill) => ({
      topics: [`${skill} fundamentals`, `Common ${skill} workflows`, `${skill} in practical projects`],
      practiceQuestions: [`Where could ${skill} help solve a real problem?`, `How would you test or verify your work with ${skill}?`],
      miniProject: `Build a small, original ${skill} project and document how it works.`,
      assignment: `Create a practical ${skill} deliverable and document the decisions you made.`,
    }),
    'Commerce and Finance': (skill) => ({
      topics: [`${skill} fundamentals`, `Interpreting records and evidence`, `Accuracy and professional practice`],
      practiceQuestions: [`What information is needed to complete a ${skill} task?`, `How would you check the accuracy of your work?`],
      miniProject: `Prepare a sample ${skill} exercise using fictional data and explain your assumptions.`,
      assignment: `Complete a ${skill} practice scenario with fictional information; do not use real client financial records.`,
    }),
    'Arts and Humanities': (skill) => ({
      topics: [`${skill} foundations`, `Research and interpretation`, `Clear presentation of ideas`],
      practiceQuestions: [`Which sources or perspectives would strengthen a ${skill} project?`, `How will you explain your interpretation to an audience?`],
      miniProject: `Create a short ${skill} portfolio piece with a note about your research and choices.`,
      assignment: `Develop an original ${skill} piece and cite or describe the sources that informed it.`,
    }),
    'Science and Research': (skill) => ({
      topics: [`${skill} foundations`, `Evidence, methods, and measurement`, `Responsible reporting of results`],
      practiceQuestions: [`What evidence would answer a ${skill} question?`, `Which limitations should be reported?`],
      miniProject: `Design a small, safe ${skill} investigation using public or simulated data.`,
      assignment: `Write a short ${skill} methods-and-findings brief; do not conduct unapproved experiments.`,
    }),
    Healthcare: (skill) => ({
      topics: [`${skill} foundations`, `Safety, ethics, and communication`, `Evidence-informed practice`],
      practiceQuestions: [`Which approved guidance applies to a ${skill} scenario?`, `How would you protect privacy and escalate concerns?`],
      miniProject: `Create a simulated ${skill} learning scenario using no real patient information.`,
      assignment: `Complete a supervised or simulated ${skill} exercise and reflect on safety and scope of practice.`,
    }),
    'Business and Management': (skill) => ({
      topics: [`${skill} foundations`, `Planning and stakeholder needs`, `Measuring outcomes and improving`],
      practiceQuestions: [`Who is affected by a ${skill} decision?`, `What evidence would show that the approach worked?`],
      miniProject: `Prepare a one-page ${skill} plan for a fictional organization or project.`,
      assignment: `Build a ${skill} case study with a clear goal, steps, risks, and measures of success.`,
    }),
    'Engineering and Architecture': (skill) => ({
      topics: [`${skill} fundamentals`, `Requirements, drawings, and constraints`, `Safety and quality checks`],
      practiceQuestions: [`Which constraints affect a ${skill} design?`, `What safety checks are needed before review?`],
      miniProject: `Develop a conceptual ${skill} design using a clearly stated, non-operational practice brief.`,
      assignment: `Submit a ${skill} design note with assumptions, checks, and applicable supervision requirements.`,
    }),
    'Education and Teaching': (skill) => ({
      topics: [`${skill} foundations`, `Learner needs and inclusive instruction`, `Feedback and assessment`],
      practiceQuestions: [`How could ${skill} support learners with different needs?`, `What evidence would show a learner understood?`],
      miniProject: `Create a short, accessible ${skill} learning activity for a defined audience.`,
      assignment: `Draft a ${skill} lesson or resource with a learning objective and a feedback check.`,
    }),
    'Hospitality and Tourism': (skill) => ({
      topics: [`${skill} foundations`, `Guest needs and service standards`, `Safety and service recovery`],
      practiceQuestions: [`How would ${skill} improve a guest experience?`, `What would you do if a service plan needs to change?`],
      miniProject: `Design a sample ${skill} guest-service plan for a fictional venue.`,
      assignment: `Prepare a ${skill} service scenario that includes accessibility, safety, and a recovery plan.`,
    }),
    'Media and Communication': (skill) => ({
      topics: [`${skill} fundamentals`, `Audience, sources, and purpose`, `Ethical and accessible communication`],
      practiceQuestions: [`Who is the audience for a ${skill} message?`, `How will you verify claims and avoid unnecessary harm?`],
      miniProject: `Create an original ${skill} communication sample and a short editorial rationale.`,
      assignment: `Produce a ${skill} draft with verified sources, intended audience, and accessibility checks.`,
    }),
    'Design and Creative Arts': (skill) => ({
      topics: [`${skill} foundations`, `Research, iteration, and visual choices`, `Feedback and accessibility`],
      practiceQuestions: [`What user or audience need should guide ${skill}?`, `How can feedback improve the next iteration?`],
      miniProject: `Create a small ${skill} portfolio piece from an original brief.`,
      assignment: `Submit a ${skill} concept with references, iterations, and a brief explanation of your choices.`,
    }),
    'Agriculture and Environment': (skill) => ({
      topics: [`${skill} foundations`, `Site conditions and observation`, `Sustainable practice and reporting`],
      practiceQuestions: [`What local conditions affect a ${skill} decision?`, `What observations should be recorded over time?`],
      miniProject: `Prepare a small ${skill} observation or planning exercise using a simulated site.`,
      assignment: `Create a ${skill} field note or plan with safety, environmental, and local-context considerations.`,
    }),
    'Skilled Trades': (skill) => ({
      topics: [`${skill} foundations`, `Tools, measurement, and preparation`, `Hazard recognition and safe work practices`],
      practiceQuestions: [`Which tools and measurements are relevant to ${skill}?`, `When must work stop for qualified supervision?`],
      miniProject: `Prepare a non-operational ${skill} practice plan or annotated diagram.`,
      assignment: `Complete a supervised or simulated ${skill} exercise and document required safety checks.`,
    }),
  };
  const learningItems = targetSkills.map((skill, index) => {
    const level = index < beginnerEnd ? 'Beginner' : index < intermediateEnd ? 'Intermediate' : 'Advanced';
    const learningCopy = roadmapCopyByDomain[careerDomain]?.(skill) || {
      topics: [`${skill} foundations`, `Applying ${skill} to your selected goals`, `Review and improve your ${skill} work`],
      practiceQuestions: [`What is one practical use of ${skill} for your goals?`, `How could you review or improve your work with ${skill}?`],
      miniProject: `Create a small practice deliverable that demonstrates ${skill}.`,
      assignment: `Complete a safe, original ${skill} exercise and note what you learned.`,
    };
    return {
      skill,
      level,
      resourceUrl: courseResources[skill] || '',
      ...learningCopy,
      preferredFormats: profile.learningPreferences,
      learnerExperienceLevel: profile.experienceLevel || 'Beginner',
      contentSource: 'personalized-template',
      aiGenerated: false,
    };
  });

  if (useMemoryStore()) {
    learningItems.forEach((item) => {
      if (!inMemoryStore.learningProgress.some((progress) =>
        String(progress.userId) === userId && progress.career === career && progress.skill === item.skill
      )) {
        inMemoryStore.learningProgress.push({
          id: createId('learning'),
          userId,
          career,
          skill: item.skill,
          level: item.level,
          resourceUrl: item.resourceUrl,
          completed: false,
          completedAt: null,
        });
      }
    });
  } else {
    await Promise.all(learningItems.map((item) => LearningProgress.updateOne(
      { userId, career, skill: item.skill },
      { $setOnInsert: { level: item.level, resourceUrl: item.resourceUrl, completed: false, completedAt: null } },
      { upsert: true }
    )));
  }

  const stored = useMemoryStore()
    ? inMemoryStore.learningProgress.filter((item) => String(item.userId) === userId && item.career === career)
    : await LearningProgress.find({ userId, career });
  const progressBySkill = new Map(stored.map((item) => [item.skill, item]));
  const roadmap = ['Beginner', 'Intermediate', 'Advanced'].map((level) => ({
    level,
    items: learningItems.filter((item) => item.level === level).map((item) => {
      const progress = progressBySkill.get(item.skill);
      return {
        ...item,
        completed: Boolean(progress?.completed),
        progressId: progress?.id || progress?._id || null,
      };
    }),
  }));
  return res.json({
    career,
    careerDomain,
    missingSkills: requiredSkillGaps,
    assessmentFocusAreas,
    hasRoleSkillMap: Boolean(careerData),
    desiredSkills: profile.desiredSkills,
    experienceLevel: profile.experienceLevel,
    dailyLearningTime: profile.dailyLearningTime,
    learningPreferences: profile.learningPreferences,
    personalization: { source: 'profile-and-skill-rules', aiGenerated: false },
    roadmap,
  });
};

export const updateLearningProgress = async (req, res) => {
  const { career, skill, level, completed } = req.body || {};
  const careerData = findCareer(career);
  if (typeof career !== 'string' || career.trim().length < 2 || career.trim().length > 100
    || typeof skill !== 'string' || !skill.trim() || skill.length > 100
    || !['Beginner', 'Intermediate', 'Advanced'].includes(level) || typeof completed !== 'boolean') {
    return res.status(400).json({ message: 'Career, skill, level, and completion status are required.' });
  }
  const canonicalCareer = careerData?.title || career.trim();
  const resourceUrl = courseResources[skill] || '';
  const userId = userIdOf(req);
  if (useMemoryStore()) {
    let progress = inMemoryStore.learningProgress.find((item) =>
      String(item.userId) === userId && item.career === canonicalCareer && item.skill === skill
    );
    if (!progress) {
      progress = { id: createId('learning'), userId, career: canonicalCareer, skill, level, resourceUrl };
      inMemoryStore.learningProgress.push(progress);
    }
    progress.level = level;
    progress.completed = completed;
    progress.completedAt = completed ? new Date() : null;
    return res.json({ progress });
  }
  const progress = await LearningProgress.findOneAndUpdate(
    { userId, career: canonicalCareer, skill },
    { level, resourceUrl, completed, completedAt: completed ? new Date() : null },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  return res.json({ progress });
};

export const getDailyStudyPlan = async (req, res) => {
  const planDate = req.query.date || new Date().toISOString().slice(0, 10);
  if (!isValidPlanDate(planDate)) return res.status(400).json({ message: 'Date must be a valid YYYY-MM-DD date.' });
  const userId = userIdOf(req);
  const profile = await getUserProfileData(userId);
  const career = findCareer(profile.preferredCareer);
  const currentSkills = new Set(profile.skills.map((skill) => skill.toLowerCase()));
  const latestAssessment = useMemoryStore()
    ? inMemoryStore.assessments
      .filter((item) => String(item.userId) === userId && item.assessmentType === 'technical-test')
      .sort((left, right) => new Date(right.assessedAt) - new Date(left.assessedAt))[0]
    : await Assessment.findOne({ userId, assessmentType: 'technical-test' }).sort({ assessedAt: -1 }).select('weakTopics assessedAt');
  const goalSkills = [...new Map([
    ...(profile.desiredSkills || []),
    ...(career?.requiredSkills || []),
    ...(latestAssessment?.weakTopics || []),
  ].filter((skill) => !currentSkills.has(skill.toLowerCase()))
    .map((skill) => [skill.toLowerCase(), skill])).values()];
  const availableMinutes = {
    '30 minutes': 30,
    '1 hour': 60,
    '2 hours': 120,
    '3+ hours': 180,
  }[profile.dailyLearningTime] || 30;
  let plan;

  if (useMemoryStore()) {
    plan = inMemoryStore.studyPlans.find((item) => String(item.userId) === userId && item.planDate === planDate);
  } else {
    plan = await StudyPlan.findOne({ userId, planDate });
  }

  if (!plan || (!plan.tasks.length && goalSkills.length)) {
    const taskCount = Math.min(goalSkills.length, Math.max(1, Math.floor(availableMinutes / 30)));
    const tasks = goalSkills.slice(0, taskCount).map((skill) => ({
      skill,
      title: `Practice ${skill} for your ${career?.title || profile.preferredCareer || 'career'} goal`,
      durationMinutes: 30,
      completed: false,
      completedAt: null,
    }));

    if (useMemoryStore()) {
      plan = {
        id: createId('study-plan'),
        userId,
        planDate,
        tasks: tasks.map((task) => ({ id: createId('study-task'), ...task })),
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      inMemoryStore.studyPlans.push(plan);
    } else {
      plan = await StudyPlan.findOneAndUpdate(
        { userId, planDate },
        { $setOnInsert: { tasks } },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      );
    }
  }

  const tasks = plan.tasks.map((task) => ({
    id: task.id || task._id,
    skill: task.skill,
    title: task.title,
    durationMinutes: task.durationMinutes,
    completed: task.completed,
    completedAt: task.completedAt,
  }));
  return res.json({
    id: plan.id || plan._id,
    planDate: plan.planDate,
    availableMinutes,
    plannedMinutes: tasks.reduce((total, task) => total + task.durationMinutes, 0),
    tasks,
    source: 'profile-based-template',
    aiGenerated: false,
  });
};

export const updateDailyStudyTask = async (req, res) => {
  const { date, skill, completed } = req.body || {};
  if (!isValidPlanDate(date) || typeof skill !== 'string' || !skill.trim() || skill.length > 100 || typeof completed !== 'boolean') {
    return res.status(400).json({ message: 'A valid date, skill, and completion status are required.' });
  }
  const userId = userIdOf(req);

  if (useMemoryStore()) {
    const plan = inMemoryStore.studyPlans.find((item) => String(item.userId) === userId && item.planDate === date);
    const task = plan?.tasks.find((item) => item.skill === skill);
    if (!task) return res.status(404).json({ message: 'Study task not found for this date.' });
    task.completed = completed;
    task.completedAt = completed ? new Date() : null;
    plan.updatedAt = new Date();
    return res.json({ task });
  }

  const plan = await StudyPlan.findOne({ userId, planDate: date });
  const task = plan?.tasks.find((item) => item.skill === skill);
  if (!task) return res.status(404).json({ message: 'Study task not found for this date.' });
  task.completed = completed;
  task.completedAt = completed ? new Date() : null;
  await plan.save();
  return res.json({ task });
};

export const getInterviewQuestions = (req, res) => {
  const role = String(req.query.role || '').trim();
  if (role.length < 2 || role.length > 100) {
    return res.status(400).json({ message: 'Choose or enter a career role between 2 and 100 characters.' });
  }
  const selected = getInterviewQuestionSet(role);
  return res.json({ role, questions: selected });
};

export const evaluateInterview = async (req, res) => {
  const { role, question, answer } = req.body || {};
  if (typeof role !== 'string' || role.trim().length < 2 || role.trim().length > 100
    || typeof question !== 'string' || !getInterviewQuestionSet(role).includes(question)
    || typeof answer !== 'string' || answer.trim().length < 20 || answer.length > 3000) {
    return res.status(400).json({ message: 'Choose a supported role and question, and provide an answer between 20 and 3000 characters.' });
  }
  if (!isGeminiConfigured()) {
    return res.status(503).json({ message: 'AI interview evaluation is unavailable. Configure GEMINI_API_KEY on the backend to enable it.' });
  }
  let evaluation;
  try {
    evaluation = await evaluateMockInterviewAnswer({ role, question, answer: answer.trim() });
  } catch (error) {
    console.error('Gemini interview evaluation failed:', error.message);
    return res.status(502).json({ message: 'The AI provider could not evaluate this answer. Please try again later.' });
  }
  if (!evaluation || !Number.isFinite(Number(evaluation.score)) || typeof evaluation.feedback !== 'string') {
    return res.status(502).json({ message: 'The AI provider returned an invalid interview evaluation. Please try again.' });
  }
  const result = {
    userId: userIdOf(req),
    role,
    question,
    answer: answer.trim(),
    score: Math.max(0, Math.min(100, Math.round(Number(evaluation.score)))),
    feedback: evaluation.feedback.slice(0, 1500),
    strengths: Array.isArray(evaluation.strengths) ? evaluation.strengths.slice(0, 5) : [],
    improvement: String(evaluation.improvement || '').slice(0, 1000),
    provider: 'gemini',
  };
  if (useMemoryStore()) {
    result.id = createId('interview');
    result.createdAt = new Date();
    inMemoryStore.interviewSessions.unshift(result);
    return res.json({ evaluation: result });
  }
  const saved = await InterviewSession.create(result);
  return res.json({ evaluation: saved });
};

export const getInterviewHistory = async (req, res) => {
  const userId = userIdOf(req);
  const sessions = useMemoryStore()
    ? inMemoryStore.interviewSessions.filter((item) => String(item.userId) === userId)
    : await InterviewSession.find({ userId }).sort({ createdAt: -1 }).limit(30);
  return res.json({ sessions });
};

export const getAIStatus = (req, res) => res.json({
  provider: 'Gemini',
  configured: isGeminiConfigured(),
  features: {
    resumeSuggestions: isGeminiConfigured(),
    interviewEvaluation: isGeminiConfigured(),
    careerChat: isGeminiConfigured(),
    flashcards: isGeminiConfigured(),
    assessmentGeneration: isGeminiConfigured(),
  },
});

export const generateAIFlashcards = async (req, res) => {
  const { topic, count = 6, difficulty = 'Beginner' } = req.body || {};
  if (typeof topic !== 'string' || topic.trim().length < 2 || topic.trim().length > 80
    || !Number.isInteger(count) || count < 2 || count > 12
    || !['Beginner', 'Intermediate', 'Advanced'].includes(difficulty)) {
    return res.status(400).json({ message: 'Provide a topic (2 to 80 characters), 2 to 12 cards, and a supported difficulty.' });
  }
  if (!isGeminiConfigured()) {
    return res.status(503).json({ message: 'AI flashcards are unavailable. Configure GEMINI_API_KEY on the backend to enable them.' });
  }
  const profile = await getUserProfileData(userIdOf(req));
  let result;
  try {
    result = await generateFlashcardsWithGemini({
      topic: topic.trim(),
      count,
      difficulty,
      profile: {
        experienceLevel: profile.experienceLevel,
        learningPreferences: profile.learningPreferences,
        interests: profile.interests,
      },
    });
  } catch (error) {
    console.error('Gemini flashcard generation failed:', error.message);
    return res.status(502).json({ message: 'The AI provider could not generate flashcards. Please try again later.' });
  }
  if (!Array.isArray(result?.cards) || result.cards.length !== count || result.cards.some((card) =>
    !card || typeof card.front !== 'string' || !card.front.trim() || card.front.length > 400
    || typeof card.back !== 'string' || !card.back.trim() || card.back.length > 400
  )) {
    return res.status(502).json({ message: 'The AI provider returned an invalid flashcard set. Please try again.' });
  }
  return res.json({
    topic: topic.trim(),
    difficulty,
    cards: result.cards.map((card) => ({ front: card.front.trim(), back: card.back.trim() })),
    provider: 'gemini',
  });
};

export const careerChat = async (req, res) => {
  const messages = req.body?.messages;
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 20 || messages.some((message) =>
    !message || !['user', 'assistant'].includes(message.role) || typeof message.content !== 'string' || message.content.length > 1200
  ) || messages[messages.length - 1]?.role !== 'user') {
    return res.status(400).json({ message: 'Provide up to 20 short user/assistant messages ending with a user question.' });
  }
  if (!isGeminiConfigured()) {
    return res.status(503).json({ message: 'Career AI chat is unavailable. Configure GEMINI_API_KEY on the backend to enable it.' });
  }
  const profile = await getUserProfileData(userIdOf(req));
  let reply;
  try {
    reply = await answerCareerQuestion({ messages, profile });
  } catch (error) {
    console.error('Gemini career chat failed:', error.message);
    return res.status(502).json({ message: 'The AI provider could not answer right now. Please try again later.' });
  }
  if (!reply) return res.status(502).json({ message: 'The AI provider returned an empty response. Please try again.' });
  return res.json({ reply, provider: 'gemini' });
};

export const generatePortfolioDescription = async (req, res) => {
  const { headline = '', projects = [] } = req.body || {};
  if (typeof headline !== 'string' || headline.length > 140 || !Array.isArray(projects) || projects.length > 20 || projects.some((project) =>
    !project || typeof project !== 'object' || Array.isArray(project)
  )) {
    return res.status(400).json({ message: 'Provide a headline under 140 characters and up to 20 portfolio projects.' });
  }
  if (!isGeminiConfigured()) {
    return res.status(503).json({ message: 'AI portfolio writing is unavailable. Configure GEMINI_API_KEY on the backend to enable it.' });
  }
  const profile = await getUserProfileData(userIdOf(req));
  let result;
  try {
    result = await generatePortfolioCopy({
      name: profile.name,
      headline,
      projects: projects.map(({ name, description, technologies }) => ({
        name: String(name || '').slice(0, 100),
        description: String(description || '').slice(0, 500),
        technologies: Array.isArray(technologies) ? technologies.slice(0, 10) : [],
      })),
      skills: profile.skills,
    });
  } catch (error) {
    console.error('Gemini portfolio copy failed:', error.message);
    return res.status(502).json({ message: 'The AI provider could not generate portfolio copy. Please try again later.' });
  }
  if (!result || typeof result.bio !== 'string' || !result.bio.trim()) {
    return res.status(502).json({ message: 'The AI provider returned an invalid portfolio description. Please try again.' });
  }
  return res.json({ bio: result.bio.trim().slice(0, 1500), provider: 'gemini' });
};

const portfolioSlug = (name, userId) => `${String(name || 'student').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 35) || 'student'}-${String(userId).slice(-6)}`;

const validatePortfolio = (body) => {
  if (typeof body.headline !== 'string' || body.headline.length > 140 || typeof body.bio !== 'string' || body.bio.length > 1500) {
    return 'Headline must be under 140 characters and bio under 1500 characters.';
  }
  if (!Array.isArray(body.skills) || body.skills.length > 40 || body.skills.some((item) => typeof item !== 'string' || item.length > 60)) {
    return 'Provide up to 40 valid skills.';
  }
  if (!Array.isArray(body.projects) || body.projects.length > 20 || body.projects.some((item) =>
    !item || typeof item.name !== 'string' || !item.name.trim() || item.name.length > 100
    || typeof item.description !== 'string' || item.description.length > 1000
    || !Array.isArray(item.technologies) || item.technologies.length > 20
    || item.technologies.some((technology) => typeof technology !== 'string' || technology.length > 60)
    || (item.url !== undefined && typeof item.url !== 'string')
    || (item.url && !normalizeUrl(item.url))
  )) {
    return 'Provide up to 20 projects with a name, description, and technologies.';
  }
  if (!Array.isArray(body.achievements) || body.achievements.length > 30 || body.achievements.some((item) => typeof item !== 'string' || item.length > 200)) {
    return 'Provide up to 30 achievements, each under 200 characters.';
  }
  return '';
};

const getOrCreatePortfolio = async (userId) => {
  if (useMemoryStore()) {
    let portfolio = inMemoryStore.portfolios.find((item) => String(item.userId) === userId);
    if (!portfolio) {
      const user = inMemoryStore.users.find((item) => String(item.id) === userId);
      portfolio = {
        id: createId('portfolio'),
        userId,
        slug: portfolioSlug(user?.name, userId),
        headline: '',
        bio: '',
        skills: await getUserSkills(userId),
        projects: [],
        achievements: [],
        isPublic: false,
      };
      inMemoryStore.portfolios.push(portfolio);
    }
    return portfolio;
  }
  const user = await User.findById(userId).select('name');
  if (!user) return null;
  return Portfolio.findOneAndUpdate(
    { userId },
    { $setOnInsert: { userId, slug: portfolioSlug(user.name, userId), skills: await getUserSkills(userId) } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
};

export const getPortfolio = async (req, res) => {
  const portfolio = await getOrCreatePortfolio(userIdOf(req));
  if (!portfolio) return res.status(404).json({ message: 'Profile not found.' });
  return res.json({ portfolio });
};

export const updatePortfolio = async (req, res) => {
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
  const validationError = validatePortfolio(body);
  if (validationError) return res.status(400).json({ message: validationError });
  const portfolio = await getOrCreatePortfolio(userIdOf(req));
  if (!portfolio) return res.status(404).json({ message: 'Profile not found.' });
  const updates = {
    headline: body.headline.trim(),
    bio: body.bio.trim(),
    skills: [...new Set(body.skills.map((skill) => skill.trim()).filter(Boolean))],
    projects: body.projects.map((project) => ({
      name: project.name.trim(),
      description: project.description.trim(),
      technologies: project.technologies.filter((item) => typeof item === 'string').map((item) => item.trim()).filter(Boolean),
      url: normalizeUrl(project.url),
    })),
    achievements: body.achievements.map((item) => item.trim()).filter(Boolean),
    isPublic: body.isPublic === true,
  };
  if (useMemoryStore()) {
    Object.assign(portfolio, updates);
    return res.json({ portfolio });
  }
  Object.assign(portfolio, updates);
  await portfolio.save();
  return res.json({ portfolio });
};

export const getPublicPortfolio = async (req, res) => {
  const portfolio = useMemoryStore()
    ? inMemoryStore.portfolios.find((item) => item.slug === req.params.slug && item.isPublic)
    : await Portfolio.findOne({ slug: req.params.slug, isPublic: true });
  if (!portfolio) return res.status(404).json({ message: 'Public portfolio not found.' });
  const user = useMemoryStore()
    ? inMemoryStore.users.find((item) => String(item.id) === String(portfolio.userId))
    : await User.findById(portfolio.userId).select('name profileImage');
  return res.json({
    portfolio: {
      slug: portfolio.slug,
      name: user?.name || 'SkillSync member',
      profileImage: user?.profileImage || '',
      headline: portfolio.headline,
      bio: portfolio.bio,
      skills: portfolio.skills,
      projects: portfolio.projects,
      achievements: portfolio.achievements,
    },
  });
};

