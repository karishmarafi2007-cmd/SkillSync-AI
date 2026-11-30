import { randomUUID } from 'node:crypto';

const resourceForTopic = (topic) => {
  const normalized = topic.toLowerCase();
  if (/english|verbal|grammar|writing|language|reading/.test(normalized)) {
    return {
      resourceName: 'British Council LearnEnglish',
      resourceUrl: 'https://learnenglish.britishcouncil.org/',
      practiceCategory: 'Verbal Ability',
    };
  }
  if (/code|javascript|python|web|program|technical|computer/.test(normalized)) {
    return {
      resourceName: 'MDN Web Docs',
      resourceUrl: 'https://developer.mozilla.org/en-US/docs/Learn',
      practiceCategory: /javascript|python|program|code/.test(normalized) ? 'Coding Challenges' : 'Web Development',
    };
  }
  if (/science|math|number|numerical|aptitude|logic|reason|ratio|percent|average|arithmetic/.test(normalized)) {
    return {
      resourceName: 'Khan Academy',
      resourceUrl: 'https://www.khanacademy.org/',
      practiceCategory: /logic|reason|sequence|deduction|pattern/.test(normalized) ? 'Logical Reasoning' : 'Numerical Aptitude',
    };
  }
  if (/communication|listening|audience|feedback|collaborat|management|delegat/.test(normalized)) {
    return {
      resourceName: 'Toastmasters Learning Resources',
      resourceUrl: 'https://www.toastmasters.org/resources',
      practiceCategory: /management|delegat/.test(normalized) ? 'Management Essentials' : 'Communication',
    };
  }
  if (/design|creative|idea|visual|prototype/.test(normalized)) {
    return {
      resourceName: 'IDEO Design Thinking',
      resourceUrl: 'https://designthinking.ideo.com/',
      practiceCategory: 'Creative Thinking',
    };
  }
  return {
    resourceName: 'OpenLearn',
    resourceUrl: 'https://www.open.edu/openlearn/',
    practiceCategory: '',
  };
};

export const validateGeneratedQuestions = (payload, { topic, difficulty, count }) => {
  if (!payload || !Array.isArray(payload.questions) || payload.questions.length !== count) {
    throw new Error(`The quiz generator must return exactly ${count} questions.`);
  }

  const seenQuestions = new Set();
  return payload.questions.map((question, index) => {
    if (!question || typeof question !== 'object') {
      throw new Error(`Generated question ${index + 1} is invalid.`);
    }

    const text = typeof question.question === 'string' ? question.question.trim() : '';
    const options = Array.isArray(question.options)
      ? question.options.map((option) => typeof option === 'string' ? option.trim() : '')
      : [];
    const explanation = typeof question.explanation === 'string' ? question.explanation.trim() : '';
    const correct = question.correctAnswer;
    const questionTopic = typeof question.topic === 'string' ? question.topic.trim() : '';
    const fingerprint = text.toLowerCase();

    if (text.length < 8 || text.length > 500 || seenQuestions.has(fingerprint)) {
      throw new Error(`Generated question ${index + 1} is missing, too long, or duplicated.`);
    }
    if (options.length !== 4 || options.some((option) => !option || option.length > 250)
      || new Set(options.map((option) => option.toLowerCase())).size !== 4) {
      throw new Error(`Generated question ${index + 1} must have four distinct, non-empty options.`);
    }
    if (!Number.isInteger(correct) || correct < 0 || correct > 3) {
      throw new Error(`Generated question ${index + 1} must have one valid correct answer.`);
    }
    if (explanation.length < 8 || explanation.length > 700) {
      throw new Error(`Generated question ${index + 1} must include a concise explanation.`);
    }

    seenQuestions.add(fingerprint);
    return {
      id: randomUUID(),
      category: topic,
      topic: questionTopic.slice(0, 100) || topic,
      difficulty,
      question: text,
      options,
      correct,
      explanation,
    };
  });
};

export const evaluateAssessment = ({ questions, answers, timeTakenSeconds }) => {
  const selectedIds = new Set(questions.map((question) => question.id));
  if (Object.entries(answers).some(([questionId, answer]) => !selectedIds.has(questionId)
    || (answer !== null && (!Number.isInteger(answer) || answer < 0 || answer > 3)))) {
    throw new Error('Answers must reference selected questions and valid option numbers.');
  }

  const details = questions.map((question) => {
    const answer = Number.isInteger(answers[question.id]) ? answers[question.id] : null;
    return {
      questionId: question.id,
      question: question.question,
      options: question.options,
      topic: question.topic,
      difficulty: question.difficulty,
      language: question.language || '',
      answer,
      correctAnswer: question.correct,
      isCorrect: answer === question.correct,
      explanation: question.explanation,
    };
  });
  const correctCount = details.filter((item) => item.isCorrect).length;
  const unansweredCount = details.filter((item) => item.answer === null).length;
  const incorrectCount = details.length - correctCount - unansweredCount;
  const matchScore = Math.round((correctCount / details.length) * 100);
  const topicResults = new Map();

  details.forEach((item) => {
    const result = topicResults.get(item.topic) || { total: 0, correct: 0 };
    result.total += 1;
    if (item.isCorrect) result.correct += 1;
    topicResults.set(item.topic, result);
  });

  const topics = [...topicResults.entries()].map(([topic, result]) => ({
    topic,
    percentage: Math.round((result.correct / result.total) * 100),
    correct: result.correct,
    total: result.total,
  }));
  const weakTopics = topics.filter((item) => item.percentage < 60).map((item) => item.topic);
  const strongTopics = topics.filter((item) => item.percentage >= 70).map((item) => item.topic);
  const performanceLevel = matchScore < 40
    ? 'Needs focus'
    : matchScore < 60
      ? 'Developing'
      : matchScore < 80
        ? 'On track'
        : 'Strong';
  const learningSuggestions = weakTopics.map((topic) => ({
    topic,
    action: `Review the core ideas in ${topic}, then try a short practice set.`,
    ...resourceForTopic(topic),
  }));

  return {
    details,
    correctCount,
    incorrectCount,
    unansweredCount,
    totalQuestions: details.length,
    totalMarks: details.length,
    matchScore,
    performanceLevel,
    strongTopics,
    weakTopics,
    topicResults: topics,
    learningSuggestions,
    nextStep: weakTopics.length
      ? `Review ${weakTopics[0]} and retake this assessment to check your progress.`
      : 'Try a harder difficulty or a related skill assessment to keep progressing.',
    timeTakenSeconds,
  };
};

export const buildAssessmentAnalytics = (assessments) => {
  const chronological = [...assessments].sort((left, right) =>
    new Date(left.assessedAt || left.createdAt) - new Date(right.assessedAt || right.createdAt)
  );
  const topicTotals = new Map();
  const categoryTotals = new Map();
  let correctCount = 0;
  let incorrectCount = 0;

  chronological.forEach((assessment) => {
    const category = assessment.category || 'General';
    const categoryTotal = categoryTotals.get(category) || { attempts: 0, scoreTotal: 0 };
    categoryTotal.attempts += 1;
    categoryTotal.scoreTotal += Number(assessment.matchScore) || 0;
    categoryTotals.set(category, categoryTotal);

    (assessment.answers || []).forEach((answer) => {
      if (answer.answer === null || answer.answer === undefined) return;
      if (answer.isCorrect) correctCount += 1;
      else incorrectCount += 1;
      const topic = answer.topic || category;
      const topicTotal = topicTotals.get(topic) || { attempts: 0, correct: 0 };
      topicTotal.attempts += 1;
      if (answer.isCorrect) topicTotal.correct += 1;
      topicTotals.set(topic, topicTotal);
    });
  });

  const activeDates = new Set(chronological.map((assessment) =>
    new Date(assessment.assessedAt || assessment.createdAt).toISOString().slice(0, 10)
  ));
  let currentStreak = 0;
  const today = new Date();
  const todayKey = today.toISOString().slice(0, 10);
  const yesterday = new Date(today);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  let currentDate = activeDates.has(todayKey) ? today : activeDates.has(yesterday.toISOString().slice(0, 10)) ? yesterday : null;
  while (currentDate && activeDates.has(currentDate.toISOString().slice(0, 10))) {
    currentStreak += 1;
    currentDate = new Date(currentDate);
    currentDate.setUTCDate(currentDate.getUTCDate() - 1);
  }

  const totalAttempts = chronological.length;
  const badges = [
    { id: 'first-test', title: 'First steps', description: 'Complete your first assessment.', unlocked: totalAttempts >= 1 },
    { id: 'five-tests', title: 'Practice streak', description: 'Complete five assessments.', unlocked: totalAttempts >= 5 },
    { id: 'perfect-score', title: 'Perfect score', description: 'Earn 100% on an assessment.', unlocked: chronological.some((assessment) => Number(assessment.matchScore) === 100) },
    { id: 'three-day-streak', title: 'Consistency', description: 'Complete assessments on three consecutive days.', unlocked: currentStreak >= 3 },
  ];

  return {
    summary: {
      totalAttempts,
      points: totalAttempts * 25,
      currentStreak,
      correctCount,
      incorrectCount,
      badges,
    },
    performanceTrend: chronological.map((assessment) => ({
      category: assessment.category || 'General',
      score: Number(assessment.matchScore) || 0,
      date: new Date(assessment.assessedAt || assessment.createdAt).toISOString(),
    })),
    categoryPerformance: [...categoryTotals.entries()].map(([category, result]) => ({
      category,
      attempts: result.attempts,
      averageScore: Math.round(result.scoreTotal / result.attempts),
    })).sort((left, right) => left.category.localeCompare(right.category)),
    skillPerformance: [...topicTotals.entries()].map(([topic, result]) => ({
      topic,
      attempts: result.attempts,
      percentage: Math.round((result.correct / result.attempts) * 100),
    })).sort((left, right) => left.topic.localeCompare(right.topic)),
  };
};
