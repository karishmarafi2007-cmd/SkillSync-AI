import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAssessmentAnalytics, evaluateAssessment, validateGeneratedQuestions } from '../services/assessmentService.js';

const sampleQuestions = [
  { id: 'q1', question: 'Question one?', options: ['A', 'B', 'C', 'D'], topic: 'Ratios', difficulty: 'Beginner', correct: 1, explanation: 'Option B is correct.' },
  { id: 'q2', question: 'Question two?', options: ['A', 'B', 'C', 'D'], topic: 'Ratios', difficulty: 'Beginner', correct: 2, explanation: 'Option C is correct.' },
  { id: 'q3', question: 'Question three?', options: ['A', 'B', 'C', 'D'], topic: 'Percentages', difficulty: 'Beginner', correct: 0, explanation: 'Option A is correct.' },
];

test('evaluates correct, incorrect, and unanswered questions with one mark each', () => {
  const result = evaluateAssessment({
    questions: sampleQuestions,
    answers: { q1: 1, q2: 0 },
    timeTakenSeconds: 42,
  });

  assert.equal(result.correctCount, 1);
  assert.equal(result.incorrectCount, 1);
  assert.equal(result.unansweredCount, 1);
  assert.equal(result.totalMarks, 3);
  assert.equal(result.matchScore, 33);
  assert.equal(result.timeTakenSeconds, 42);
  assert.deepEqual(result.weakTopics, ['Ratios', 'Percentages']);
  assert.equal(result.learningSuggestions[0].practiceCategory, 'Numerical Aptitude');
});

test('rejects answers for questions outside the active quiz', () => {
  assert.throws(() => evaluateAssessment({
    questions: sampleQuestions,
    answers: { unrelated: 0 },
    timeTakenSeconds: 0,
  }), /selected questions/);
});

test('validates generated question count, four options, correct index, and explanation', () => {
  const payload = {
    questions: [{
      question: 'Which option demonstrates a clear concept?',
      options: ['First choice', 'Second choice', 'Third choice', 'Fourth choice'],
      correctAnswer: 2,
      topic: 'Concepts',
      explanation: 'The third choice applies the concept correctly.',
    }],
  };
  const questions = validateGeneratedQuestions(payload, { topic: 'Study skills', difficulty: 'Beginner', count: 1 });

  assert.equal(questions.length, 1);
  assert.equal(questions[0].correct, 2);
  assert.equal(questions[0].category, 'Study skills');
  assert.equal('id' in questions[0], true);
  assert.throws(() => validateGeneratedQuestions({
    questions: [{ ...payload.questions[0], options: ['One', 'One', 'Three', 'Four'] }],
  }, { topic: 'Study skills', difficulty: 'Beginner', count: 1 }), /four distinct/);
});

test('builds performance, topic, points, and streak analytics from saved attempts', () => {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const analytics = buildAssessmentAnalytics([
    {
      category: 'Numerical Aptitude',
      matchScore: 100,
      assessedAt: yesterday,
      answers: [{ topic: 'Ratios', answer: 0, isCorrect: true }],
    },
    {
      category: 'Numerical Aptitude',
      matchScore: 50,
      assessedAt: today,
      answers: [{ topic: 'Ratios', answer: 1, isCorrect: false }],
    },
  ]);

  assert.equal(analytics.summary.totalAttempts, 2);
  assert.equal(analytics.summary.points, 50);
  assert.equal(analytics.summary.correctCount, 1);
  assert.equal(analytics.summary.incorrectCount, 1);
  assert.equal(analytics.summary.currentStreak, 2);
  assert.equal(analytics.categoryPerformance[0].averageScore, 75);
  assert.equal(analytics.skillPerformance[0].percentage, 50);
  assert.equal(analytics.summary.badges.find((badge) => badge.id === 'perfect-score').unlocked, true);
});
