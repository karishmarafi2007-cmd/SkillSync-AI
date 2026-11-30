import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, Award, BarChart3, BookOpenCheck, Check, CheckCircle2,
  Clock3, Flame, Sparkles, Target, TrendingUp,
} from 'lucide-react';
import {
  ArcElement, BarController, BarElement, CategoryScale, Chart as ChartJS, DoughnutController,
  Legend, LinearScale, LineController, LineElement, PointElement, Tooltip,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../services/api';

ChartJS.register(
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  DoughnutController,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
);

const difficultyOptions = ['Beginner', 'Intermediate', 'Advanced'];
const EMPTY_CHART_DATA = [];
const difficultyLabel = (difficulty) => ({
  Beginner: 'Beginner · Easy',
  Intermediate: 'Intermediate · Medium',
  Advanced: 'Advanced · Hard',
}[difficulty] || difficulty);
const questionTypes = [
  { value: 'mixed', label: 'Mixed question styles' },
  { value: 'conceptual', label: 'Conceptual knowledge' },
  { value: 'scenario', label: 'Real-world scenarios' },
  { value: 'problem-solving', label: 'Problem solving' },
];
const languages = ['JavaScript', 'Python', 'C Programming'];
const tabs = [
  { id: 'assessments', label: 'Assessment centre' },
  { id: 'generator', label: 'AI quiz generator' },
  { id: 'results', label: 'Results & analytics' },
  { id: 'history', label: 'Test history' },
  { id: 'profile', label: 'Skill profile' },
];

const formatTime = (seconds = 0) => {
  const safeSeconds = Math.max(0, Number(seconds) || 0);
  return `${Math.floor(safeSeconds / 60).toString().padStart(2, '0')}:${(safeSeconds % 60).toString().padStart(2, '0')}`;
};

const formatDate = (date) => {
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime()) ? 'Date unavailable' : parsed.toLocaleString();
};

const requestMessage = (error, fallback) => error.response?.data?.message || fallback;

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  animation: { duration: 500 },
  plugins: {
    legend: { display: false },
    tooltip: { callbacks: { label: (context) => ` ${context.parsed.y}%` } },
  },
  scales: {
    x: { grid: { display: false }, ticks: { color: '#526078' }, border: { display: false } },
    y: { min: 0, max: 100, ticks: { color: '#526078', callback: (value) => `${value}%` }, grid: { color: 'rgba(23,36,61,.07)' }, border: { display: false } },
  },
};

const trendOptions = {
  ...chartOptions,
  plugins: {
    ...chartOptions.plugins,
    tooltip: { callbacks: { label: (context) => ` ${context.parsed.y}% · ${context.dataset.categoryLabels[context.dataIndex]}` } },
  },
};

const AssessmentCentrePage = () => {
  const [searchParams] = useSearchParams();
  const requestedCategory = searchParams.get('category');
  const [activeTab, setActiveTab] = useState('assessments');
  const [profile, setProfile] = useState(null);
  const [userSkills, setUserSkills] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [history, setHistory] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [difficulty, setDifficulty] = useState('Beginner');
  const [questionCount, setQuestionCount] = useState(1);
  const [language, setLanguage] = useState(languages[0]);
  const [timed, setTimed] = useState(true);
  const [aiTopic, setAiTopic] = useState('');
  const [aiDifficulty, setAiDifficulty] = useState('Beginner');
  const [aiCount, setAiCount] = useState(5);
  const [aiQuestionType, setAiQuestionType] = useState('mixed');
  const [aiTimed, setAiTimed] = useState(true);
  const [quiz, setQuiz] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [result, setResult] = useState(null);
  const quizStartedAtRef = useRef(0);
  const submitInProgressRef = useRef(false);
  const submitTestRef = useRef(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/users/profile'),
      api.get('/features/assessment/history'),
      api.get('/skills'),
      api.get('/features/assessment/categories'),
      api.get('/features/ai/status'),
    ]).then(([profileResponse, historyResponse, skillsResponse, categoriesResponse, aiResponse]) => {
      if (!active) return;
      const availableCategories = categoriesResponse.data.categories || [];
      setProfile(profileResponse.data);
      setUserSkills(skillsResponse.data);
      setHistory(historyResponse.data.assessments || []);
      setAnalytics(historyResponse.data.analytics || null);
      setCategories(availableCategories);
      setSelectedCategory(
        availableCategories.some((category) => category.name === requestedCategory)
          ? requestedCategory
          : categoriesResponse.data.recommendedCategories?.[0] || availableCategories[0]?.name || '',
      );
      setAiConfigured(Boolean(aiResponse.data.features?.assessmentGeneration));
    }).catch((requestError) => {
      if (active) setError(requestMessage(requestError, 'Could not load your profile and assessment centre.'));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [requestedCategory]);

  const selectedCategoryInfo = categories.find((item) => item.name === selectedCategory);
  const availableBankQuestions = selectedCategoryInfo?.maxQuestionCounts?.[difficulty] || 1;
  const answeredCount = Object.keys(answers).length;
  const unansweredCount = questions.length - answeredCount;
  const currentQuestionData = questions[currentQuestion];
  const summary = analytics?.summary || {
    totalAttempts: 0,
    points: 0,
    currentStreak: 0,
    correctCount: 0,
    incorrectCount: 0,
    badges: [],
  };
  const categoryPerformance = analytics?.categoryPerformance || EMPTY_CHART_DATA;
  const skillPerformance = analytics?.skillPerformance || EMPTY_CHART_DATA;
  const performanceTrend = analytics?.performanceTrend || EMPTY_CHART_DATA;

  const categoryChart = useMemo(() => ({
    labels: categoryPerformance.map((item) => item.category),
    datasets: [{
      label: 'Average score',
      data: categoryPerformance.map((item) => item.averageScore),
      backgroundColor: '#159d91',
      hoverBackgroundColor: '#7864c8',
      borderRadius: 7,
      maxBarThickness: 38,
    }],
  }), [categoryPerformance]);

  const topicChart = useMemo(() => ({
    labels: skillPerformance.map((item) => item.topic),
    datasets: [{
      label: 'Correct answers',
      data: skillPerformance.map((item) => item.percentage),
      backgroundColor: '#7864c8',
      hoverBackgroundColor: '#159d91',
      borderRadius: 7,
      maxBarThickness: 30,
    }],
  }), [skillPerformance]);

  const trendChart = useMemo(() => ({
    labels: performanceTrend.map((item) => new Date(item.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })),
    datasets: [{
      label: 'Assessment score',
      data: performanceTrend.map((item) => item.score),
      categoryLabels: performanceTrend.map((item) => item.category),
      borderColor: '#7864c8',
      backgroundColor: 'rgba(120,100,200,.12)',
      pointBackgroundColor: '#159d91',
      pointRadius: 4,
      tension: 0.35,
      fill: true,
    }],
  }), [performanceTrend]);

  const answerChart = useMemo(() => ({
    labels: ['Correct', 'Incorrect'],
    datasets: [{
      data: [summary.correctCount, summary.incorrectCount],
      backgroundColor: ['#159d91', '#d97583'],
      borderColor: '#fff',
      borderWidth: 3,
      hoverOffset: 6,
    }],
  }), [summary.correctCount, summary.incorrectCount]);

  const startQuestionBankQuiz = async (overrides = {}) => {
    const category = overrides.category || selectedCategory;
    const level = overrides.difficulty || difficulty;
    const count = overrides.count || questionCount;
    const quizTimed = overrides.timed ?? timed;
    if (!category) {
      setError('Choose an assessment category first.');
      return;
    }
    setBusy(true);
    setError('');
    setResult(null);
    setConfirmSubmit(false);
    try {
      const { data } = await api.get('/features/assessment/questions', {
        params: {
          category,
          difficulty: level,
          count,
          language: category === 'Coding Challenges' ? language : '',
          timed: quizTimed,
        },
      });
      setQuiz(data);
      setQuestions(data.questions || []);
      setAnswers({});
      setCurrentQuestion(0);
      setTimeLeft(data.durationSeconds || 0);
      setElapsedTime(0);
      setActiveTab('assessments');
    } catch (requestError) {
      setError(requestMessage(requestError, 'Could not load this assessment.'));
    } finally {
      setBusy(false);
    }
  };

  const startAIGeneratedQuiz = async (overrides = {}) => {
    const topic = overrides.topic ?? aiTopic;
    const level = overrides.difficulty || aiDifficulty;
    const count = overrides.count || aiCount;
    const questionType = overrides.questionType || aiQuestionType;
    const quizTimed = overrides.timed ?? aiTimed;
    if (!aiConfigured) {
      setError('AI quiz generation is unavailable. Configure GEMINI_API_KEY on the backend to enable it.');
      return;
    }
    setBusy(true);
    setError('');
    setResult(null);
    setConfirmSubmit(false);
    try {
      const { data } = await api.post('/features/assessment/generate', {
        topic,
        difficulty: level,
        count,
        questionType,
        timed: quizTimed,
      });
      setQuiz(data);
      setQuestions(data.questions || []);
      setAnswers({});
      setCurrentQuestion(0);
      setTimeLeft(data.durationSeconds || 0);
      setElapsedTime(0);
      setActiveTab('assessments');
    } catch (requestError) {
      setError(requestMessage(requestError, 'Could not generate an AI assessment.'));
    } finally {
      setBusy(false);
    }
  };

  const submitQuiz = useCallback(async (timedOut = false) => {
    if (!quiz || submitInProgressRef.current) return;
    submitInProgressRef.current = true;
    setBusy(true);
    setError('');
    setConfirmSubmit(false);
    const elapsed = quiz.timed
      ? timedOut ? quiz.durationSeconds : Math.min(quiz.durationSeconds, Math.floor((Date.now() - quizStartedAtRef.current) / 1000))
      : Math.floor((Date.now() - quizStartedAtRef.current) / 1000);
    try {
      const { data } = await api.post('/features/assessment/submit', {
        sessionId: quiz.sessionId,
        answers,
        timeTakenSeconds: elapsed,
      });
      setResult(data.assessment);
      setHistory((previous) => [data.assessment, ...previous.filter((item) => item.id !== data.assessment.id && item._id !== data.assessment._id)]);
      setQuestions([]);
      setQuiz(null);
      setTimeLeft(0);
      setActiveTab('results');
      try {
        const { data: historyData } = await api.get('/features/assessment/history');
        setHistory(historyData.assessments || []);
        setAnalytics(historyData.analytics || null);
      } catch (historyError) {
        setError(requestMessage(historyError, 'Your result was saved, but the latest analytics could not be refreshed.'));
      }
    } catch (requestError) {
      setError(requestMessage(requestError, 'Could not submit your assessment.'));
    } finally {
      submitInProgressRef.current = false;
      setBusy(false);
    }
  }, [answers, quiz]);

  useEffect(() => {
    submitTestRef.current = submitQuiz;
  }, [submitQuiz]);

  useEffect(() => {
    if (!quiz || !questions.length) return undefined;
    quizStartedAtRef.current = Date.now();
    const intervalId = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - quizStartedAtRef.current) / 1000);
      setElapsedTime(elapsed);
      if (quiz.timed) {
        const remaining = Math.max(0, quiz.durationSeconds - elapsed);
        setTimeLeft(remaining);
        if (remaining === 0) {
          window.clearInterval(intervalId);
          submitTestRef.current?.(true);
        }
      }
    }, 250);
    return () => window.clearInterval(intervalId);
  }, [quiz, questions.length]);

  const reviewAttempt = (attempt) => {
    setResult(attempt);
    setActiveTab('results');
    setError('');
  };

  const retakeAssessment = () => {
    if (!result) return;
    if (result.source === 'ai-generated') {
      setAiTopic(result.category);
      setAiDifficulty(result.difficulty || 'Beginner');
      setAiCount(Math.min(20, Math.max(1, result.totalQuestions || 5)));
      setAiQuestionType(result.questionType || 'mixed');
      setAiTimed(result.timed !== false);
      setActiveTab('generator');
      startAIGeneratedQuiz({
        topic: result.category,
        difficulty: result.difficulty,
        count: Math.min(20, Math.max(1, result.totalQuestions || 5)),
        questionType: result.questionType,
        timed: result.timed !== false,
      });
      return;
    }
    setSelectedCategory(result.category);
    setDifficulty(result.difficulty || 'Beginner');
    setQuestionCount(Math.min(result.totalQuestions || 1, 10));
    setTimed(result.timed !== false);
    startQuestionBankQuiz({
      category: result.category,
      difficulty: result.difficulty || 'Beginner',
      count: Math.min(result.totalQuestions || 1, 10),
      timed: result.timed !== false,
    });
  };

  const renderResult = (attempt) => {
    const reportAnswers = attempt?.answers || [];
    const unanswered = attempt?.unansweredCount ?? reportAnswers.filter((item) => item.answer === null || item.answer === undefined).length;
    return (
      <div className="assessment-result">
        <div className="assessment-result-heading">
          <div>
            <span className="eyebrow">Assessment report</span>
            <h3>{attempt.category}</h3>
            <p>{formatDate(attempt.assessedAt)} · {attempt.difficulty || 'General'} · {attempt.source === 'ai-generated' ? 'AI generated' : 'Question bank'}</p>
          </div>
          <div className="assessment-score-ring" aria-label={`${attempt.matchScore}% score`}>
            <strong>{attempt.matchScore}%</strong><span>score</span>
          </div>
        </div>
        <div className="assessment-metric-grid">
          <div><span>Total questions</span><strong>{attempt.totalQuestions || reportAnswers.length}</strong></div>
          <div><span>Correct</span><strong>{attempt.correctCount || 0}</strong></div>
          <div><span>Incorrect</span><strong>{attempt.incorrectCount || 0}</strong></div>
          <div><span>Unanswered</span><strong>{unanswered}</strong></div>
          <div><span>Total marks</span><strong>{attempt.totalMarks ?? attempt.totalQuestions ?? reportAnswers.length}</strong></div>
          <div><span>Time taken</span><strong>{formatTime(attempt.timeTakenSeconds)}</strong></div>
        </div>
        <div className="assessment-performance-note">
          <Target size={18} />
          <span>Performance level</span>
          <strong>{attempt.performanceLevel || (attempt.matchScore >= 80 ? 'Strong' : attempt.matchScore >= 60 ? 'On track' : 'Developing')}</strong>
        </div>
        <div className="assessment-topic-grid">
          <section>
            <h4><CheckCircle2 size={16} /> Strong areas</h4>
            {attempt.strongTopics?.length ? <div className="chip-list">{attempt.strongTopics.map((topic) => <span className="chip" key={topic}>{topic}</span>)}</div> : <p>No strong areas were identified in this attempt yet.</p>}
          </section>
          <section>
            <h4><Target size={16} /> Focus areas</h4>
            {attempt.weakTopics?.length ? <div className="chip-list">{attempt.weakTopics.map((topic) => <span className="chip" key={topic}>{topic}</span>)}</div> : <p>No weak topics were identified in this attempt.</p>}
          </section>
        </div>
        <section className="assessment-learning-next">
          <h4><BookOpenCheck size={17} /> What to learn next</h4>
          <p>{attempt.nextStep || 'Try a related assessment to keep building your skills.'}</p>
          {attempt.learningSuggestions?.length ? (
            <div className="assessment-resource-list">
              {attempt.learningSuggestions.map((suggestion) => (
                <article key={suggestion.topic}>
                  <strong>{suggestion.topic}</strong>
                  <p>{suggestion.action}</p>
                  <a href={suggestion.resourceUrl} target="_blank" rel="noreferrer">{suggestion.resourceName} <ArrowRight size={13} /></a>
                  {suggestion.practiceCategory ? (
                    <button
                      type="button"
                      className="assessment-practice-link"
                      onClick={() => startQuestionBankQuiz({ category: suggestion.practiceCategory, difficulty: 'Beginner', count: 1, timed: false })}
                    >
                      Practice {suggestion.practiceCategory}
                    </button>
                  ) : null}
                </article>
              ))}
            </div>
          ) : null}
          <div className="assessment-result-actions">
            <button type="button" className="primary-btn" onClick={retakeAssessment}>Retake assessment</button>
            <button type="button" className="secondary-btn" onClick={() => setActiveTab('assessments')}>Explore practice tests</button>
          </div>
        </section>
        <details className="assessment-answer-review">
          <summary>Review answers and explanations</summary>
          {reportAnswers.map((answer, index) => (
            <article className={`answer-review${answer.isCorrect ? ' correct' : ' incorrect'}`} key={answer.questionId || `${attempt._id || attempt.id}-${index}`}>
              <strong>{index + 1}. {answer.question}</strong>
              <small>{answer.topic} · {answer.difficulty}</small>
              <p>{answer.answer === null || answer.answer === undefined ? 'Unanswered' : answer.isCorrect ? 'Your answer was correct.' : `Your answer: ${answer.options?.[answer.answer] || 'Not selected'}`}</p>
              <p>Correct answer: {answer.correctAnswer + 1}. {answer.options?.[answer.correctAnswer]}</p>
              <small>{answer.explanation}</small>
            </article>
          ))}
        </details>
      </div>
    );
  };

  return (
    <div className="page-shell assessment-centre-page">
      <header className="page-header">
        <div>
          <span className="eyebrow">Skill assessment centre</span>
          <h2>Practice, measure, and grow your skills</h2>
          <p>Personalized assessments for learners and professionals at every stage.</p>
        </div>
      </header>

      <div className="feature-tabs assessment-tabs" role="tablist" aria-label="Assessment centre sections">
        {tabs.map((tab) => (
          <button key={tab.id} type="button" role="tab" aria-selected={activeTab === tab.id} className={activeTab === tab.id ? 'active' : ''} onClick={() => setActiveTab(tab.id)}>
            {tab.label}
          </button>
        ))}
      </div>

      {error ? <p className="error-message" role="alert">{error}</p> : null}
      {loading ? <div className="loading-box" role="status">Loading your assessment centre…</div> : null}

      {!loading && activeTab === 'assessments' ? (
        <section className="panel-card form-card">
          {quiz && currentQuestionData ? (
            <div className="assessment-active-quiz">
              <div className="assessment-quiz-topline">
                <div><span className="eyebrow">{quiz.source === 'ai-generated' ? 'AI generated quiz' : 'Skill assessment'}</span><h3>{quiz.category}</h3><p>{quiz.difficulty} · {questions.length} questions</p></div>
                <div className={`assessment-timer${quiz.timed && timeLeft <= 10 ? ' urgent' : ''}`} role="timer">
                  <Clock3 size={16} /><span>{quiz.timed ? `Time left ${formatTime(timeLeft)}` : `Elapsed ${formatTime(elapsedTime)}`}</span>
                </div>
              </div>
              <div className="assessment-progress-copy"><span>Question {currentQuestion + 1} of {questions.length}</span><strong>{answeredCount}/{questions.length} answered</strong></div>
              <div className="progress-track" role="progressbar" aria-label="Quiz question progress" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={currentQuestion + 1}>
                <span className="progress-fill" style={{ width: `${((currentQuestion + 1) / questions.length) * 100}%` }} />
              </div>
              <nav className="assessment-question-nav" aria-label="Question navigation">
                {questions.map((question, index) => (
                  <button
                    key={question.id}
                    type="button"
                    className={`${currentQuestion === index ? 'current' : ''}${Number.isInteger(answers[question.id]) ? ' answered' : ''}`}
                    onClick={() => setCurrentQuestion(index)}
                    aria-label={`Question ${index + 1}${Number.isInteger(answers[question.id]) ? ', answered' : ', unanswered'}`}
                    aria-current={currentQuestion === index ? 'step' : undefined}
                  >
                    {index + 1}{Number.isInteger(answers[question.id]) ? <Check size={12} aria-hidden="true" /> : null}
                  </button>
                ))}
              </nav>
              <fieldset className="question-card assessment-current-question">
                <legend>{currentQuestion + 1}. {currentQuestionData.question}</legend>
                <small className="assessment-question-meta">{currentQuestionData.topic} · {currentQuestionData.difficulty}{currentQuestionData.language ? ` · ${currentQuestionData.language}` : ''}</small>
                <div className="answer-options">
                  {currentQuestionData.options.map((option, optionIndex) => (
                    <label key={`${currentQuestionData.id}-${optionIndex}`}>
                      <input type="radio" name={currentQuestionData.id} checked={answers[currentQuestionData.id] === optionIndex} onChange={() => setAnswers((previous) => ({ ...previous, [currentQuestionData.id]: optionIndex }))} />
                      <span>{option}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="assessment-question-actions">
                <button type="button" className="secondary-btn" onClick={() => setCurrentQuestion((index) => Math.max(0, index - 1))} disabled={currentQuestion === 0}><ArrowLeft size={15} /> Previous</button>
                {currentQuestion < questions.length - 1 ? (
                  <button type="button" className="primary-btn" onClick={() => setCurrentQuestion((index) => Math.min(questions.length - 1, index + 1))}>Next question <ArrowRight size={15} /></button>
                ) : (
                  <button type="button" className="primary-btn" onClick={() => setConfirmSubmit(true)} disabled={busy}>{busy ? 'Submitting…' : 'Submit test'}</button>
                )}
              </div>
              <p className="assessment-unanswered-note">{unansweredCount ? `${unansweredCount} question${unansweredCount === 1 ? '' : 's'} still unanswered. You can submit now or revisit them.` : 'All questions answered. Review your selections before submitting.'}</p>
              <button type="button" className="assessment-submit-link" onClick={() => setConfirmSubmit(true)} disabled={busy}>Submit test now</button>
            </div>
          ) : (
            <>
              <div className="assessment-section-heading">
                <div><span className="assessment-section-icon"><BarChart3 size={19} /></span><div><h3>Choose a practice assessment</h3><p>Recommendations use your saved profile and past results. You can explore any category.</p></div></div>
              </div>
              {categories.some((item) => item.recommended) ? (
                <div className="assessment-recommendation-grid">
                  {categories.filter((item) => item.recommended).slice(0, 3).map((item) => (
                    <button type="button" className={`assessment-recommendation-card${selectedCategory === item.name ? ' selected' : ''}`} key={item.name} onClick={() => { setSelectedCategory(item.name); setQuestionCount(1); }}>
                      <Sparkles size={16} /><strong>{item.name}</strong><span>{item.recommendationReason || 'Recommended for your profile'}</span>
                      {item.previousAverageScore !== null ? <small>Previous average: {item.previousAverageScore}%</small> : null}
                    </button>
                  ))}
                </div>
              ) : null}
              <div className="test-controls assessment-controls">
                <label>Assessment category
                  <select value={selectedCategory} onChange={(event) => { setSelectedCategory(event.target.value); setQuestionCount(1); }}>
                    {categories.map((item) => <option key={item.name} value={item.name}>{item.name}{item.recommended ? ' · Recommended' : ''}</option>)}
                  </select>
                </label>
                <label>Difficulty
                  <select value={difficulty} onChange={(event) => { setDifficulty(event.target.value); setQuestionCount(1); }}>
                    {difficultyOptions.map((item) => <option key={item} value={item}>{difficultyLabel(item)}</option>)}
                  </select>
                </label>
                <label>Number of questions
                  <select value={Math.min(questionCount, availableBankQuestions)} onChange={(event) => setQuestionCount(Number(event.target.value))}>
                    {Array.from({ length: Math.max(1, availableBankQuestions) }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{count}</option>)}
                  </select>
                </label>
                {selectedCategory === 'Coding Challenges' ? <label>Programming language
                  <select value={language} onChange={(event) => setLanguage(event.target.value)}>{languages.map((item) => <option key={item}>{item}</option>)}</select>
                </label> : null}
                <label className="assessment-toggle-control"><input type="checkbox" checked={timed} onChange={(event) => setTimed(event.target.checked)} /><span>Timed quiz · 30 seconds per question</span></label>
                <button type="button" className="primary-btn" onClick={() => startQuestionBankQuiz()} disabled={busy || !categories.length}>{busy ? 'Preparing…' : 'Start assessment'}</button>
              </div>
              <div className="assessment-category-chips">
                <strong>Assessment areas</strong>
                <span>Aptitude</span><span>Logical reasoning</span><span>Numerical ability</span><span>Verbal ability</span><span>General knowledge</span><span>Subject specific</span><span>Professional skills</span><span>Technical skills</span><span>Creative thinking</span>
              </div>
              <p className="assessment-source-note">Question-bank tests are prepared and scored by SkillSync AI. Use the AI quiz generator to create a topic-specific quiz when Gemini is configured.</p>
            </>
          )}
        </section>
      ) : null}

      {!loading && activeTab === 'generator' ? (
        <section className="panel-card form-card assessment-generator">
          <div className="assessment-section-heading">
            <div><span className="assessment-section-icon purple"><Sparkles size={19} /></span><div><h3>Build a topic-specific quiz with AI</h3><p>Generated questions are checked for four unique options, a single correct answer, and a clear explanation before the quiz starts.</p></div></div>
          </div>
          {!aiConfigured ? <p className="warning-message">AI quiz generation is not configured. Add GEMINI_API_KEY to backend/.env and restart the API. The question-bank assessments remain available.</p> : <p className="provider-status available">Gemini quiz generation is available.</p>}
          <div className="assessment-generator-grid">
            <label className="assessment-generator-topic">Topic or subject<input value={aiTopic} onChange={(event) => setAiTopic(event.target.value)} maxLength={120} placeholder="e.g. algebra, patient communication, JavaScript arrays" /></label>
            <label>Difficulty<select value={aiDifficulty} onChange={(event) => setAiDifficulty(event.target.value)}>{difficultyOptions.map((item) => <option key={item} value={item}>{difficultyLabel(item)}</option>)}</select></label>
            <label>Number of questions<select value={aiCount} onChange={(event) => setAiCount(Number(event.target.value))}>{[1, 3, 5, 10, 15, 20].map((count) => <option key={count} value={count}>{count}</option>)}</select></label>
            <label>Question style<select value={aiQuestionType} onChange={(event) => setAiQuestionType(event.target.value)}>{questionTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
            <label className="assessment-toggle-control"><input type="checkbox" checked={aiTimed} onChange={(event) => setAiTimed(event.target.checked)} /><span>Timed quiz · 30 seconds per question</span></label>
          </div>
          <p className="assessment-source-note">AI-generated content can contain mistakes. Review each explanation and consult trusted learning materials for important decisions.</p>
          <button type="button" className="primary-btn" onClick={() => startAIGeneratedQuiz()} disabled={busy || !aiConfigured || aiTopic.trim().length < 2}>{busy ? 'Generating and validating…' : 'Generate AI quiz'}</button>
        </section>
      ) : null}

      {!loading && activeTab === 'results' ? (
        <div className="assessment-results-layout">
          {result ? <section className="panel-card form-card">{renderResult(result)}</section> : (
            <section className="panel-card form-card assessment-empty-report"><Target size={25} /><h3>Your result analysis will appear here</h3><p>Complete an assessment to see marks, answer review, strong and weak areas, and tailored learning suggestions.</p><button type="button" className="primary-btn" onClick={() => setActiveTab('assessments')}>Explore assessments</button></section>
          )}
          <section className="panel-card form-card assessment-analytics">
            <div className="assessment-section-heading">
              <div><span className="assessment-section-icon"><TrendingUp size={19} /></span><div><h3>Your learning analytics</h3><p>Charts use your saved assessment attempts only.</p></div></div>
            </div>
            <div className="assessment-achievement-grid">
              <div><Award size={18} /><span>Points earned</span><strong>{summary.points}</strong></div>
              <div><CheckCircle2 size={18} /><span>Tests completed</span><strong>{summary.totalAttempts}</strong></div>
              <div><Flame size={18} /><span>Assessment streak</span><strong>{summary.currentStreak} day{summary.currentStreak === 1 ? '' : 's'}</strong></div>
            </div>
            <div className="assessment-chart-grid">
              <article className="assessment-chart-card"><h4>Average performance by assessment</h4>{categoryPerformance.length ? <div className="assessment-chart"><Bar data={categoryChart} options={chartOptions} /></div> : <p className="history-empty">Complete assessments to compare category scores.</p>}</article>
              <article className="assessment-chart-card"><h4>Correct vs. incorrect answers</h4>{summary.correctCount + summary.incorrectCount ? <div className="assessment-chart assessment-doughnut"><Doughnut data={answerChart} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: '#526078', usePointStyle: true, boxWidth: 9 } } } }} /></div> : <p className="history-empty">Your answered questions will appear here.</p>}</article>
              <article className="assessment-chart-card"><h4>Score over time</h4>{performanceTrend.length ? <div className="assessment-chart"><Line data={trendChart} options={trendOptions} /></div> : <p className="history-empty">Take more assessments to track improvement.</p>}</article>
              <article className="assessment-chart-card"><h4>Topic-wise skill comparison</h4>{skillPerformance.length ? <div className="assessment-chart"><Bar data={topicChart} options={{ ...chartOptions, indexAxis: 'y', scales: { ...chartOptions.scales, x: chartOptions.scales.y, y: chartOptions.scales.x } }} /></div> : <p className="history-empty">Topic comparisons appear after you complete assessments.</p>}</article>
            </div>
            <div className="assessment-badges">
              <h4>Assessment badges</h4>
              {summary.badges?.length ? summary.badges.map((badge) => (
                <div className={`assessment-badge${badge.unlocked ? ' unlocked' : ''}`} key={badge.id}>
                  <Award size={17} /><span><strong>{badge.title}</strong><small>{badge.description}</small></span><b>{badge.unlocked ? 'Earned' : 'In progress'}</b>
                </div>
              )) : <p>Complete an assessment to start earning badges.</p>}
            </div>
          </section>
        </div>
      ) : null}

      {!loading && activeTab === 'history' ? (
        <section className="panel-card form-card assessment-history">
          <div className="assessment-section-heading"><div><span className="assessment-section-icon"><Clock3 size={19} /></span><div><h3>Your previous attempts</h3><p>Results are private to your account and saved with the questions and answers from each attempt.</p></div></div></div>
          {history.length ? history.map((attempt) => (
            <article className="history-item assessment-history-item" key={attempt._id || attempt.id}>
              <div><strong>{attempt.category || 'Assessment'}</strong><p>{formatDate(attempt.assessedAt)} · {attempt.difficulty || 'General'} · {attempt.correctCount || 0}/{attempt.totalQuestions || attempt.answers?.length || 0} correct · {formatTime(attempt.timeTakenSeconds || 0)} · {attempt.source === 'ai-generated' ? 'AI quiz' : 'Question bank'}</p></div>
              <div className="assessment-history-actions"><span className="score-pill">{attempt.matchScore}%</span><button type="button" className="secondary-btn" onClick={() => reviewAttempt(attempt)}>Review</button></div>
            </article>
          )) : <div className="assessment-empty-history"><BarChart3 size={25} /><strong>No assessments completed yet</strong><p>Choose an assessment to create your first saved result.</p><button type="button" className="primary-btn" onClick={() => setActiveTab('assessments')}>Find a test</button></div>}
        </section>
      ) : null}

      {!loading && activeTab === 'profile' ? (
        <section className="panel-card form-card">
          <h3>Your universal career profile</h3>
          <p>Assessment recommendations consider your saved education, career goals, interests, and skills. Add or edit this information at any time.</p>
          <div className="profile-summary-grid">
            <p><strong>Education</strong><span>{profile?.educationBackground || profile?.education || 'Not added'}</span></p>
            <p><strong>Current course or qualification</strong><span>{profile?.currentCourse || 'Not added'}</span></p>
            <p><strong>Career stage</strong><span>{profile?.careerStage || 'Not added'}</span></p>
            <p><strong>Preferred career</strong><span>{profile?.preferredCareer || 'Not selected'}</span></p>
          </div>
          <p><strong>Career domains:</strong> {(profile?.careerDomains || []).join(', ') || 'Not selected'}</p>
          <p><strong>Interests:</strong> {(profile?.interests || []).join(', ') || 'Not added'}</p>
          <div className="chip-list">{userSkills.map((skill) => <span className="chip" key={skill.id || skill._id || skill.name}>{skill.name} · {skill.category} · {skill.proficiency}</span>)}{!userSkills.length ? <span>No skills added yet.</span> : null}</div>
          <div className="assessment-profile-actions"><Link to="/onboarding" className="primary-btn">Edit career preferences</Link><Link to="/skills" className="secondary-btn">Manage skill profile</Link></div>
        </section>
      ) : null}

      {confirmSubmit ? (
        <div className="assessment-dialog-backdrop">
          <section className="assessment-submit-dialog" role="dialog" aria-modal="true" aria-labelledby="assessment-submit-title">
            <h3 id="assessment-submit-title">Submit this assessment?</h3>
            <p>{unansweredCount ? `${unansweredCount} question${unansweredCount === 1 ? '' : 's'} will be marked unanswered.` : 'Your answers will be scored and saved to your history.'} You cannot change answers after submitting.</p>
            <div><button type="button" className="secondary-btn" onClick={() => setConfirmSubmit(false)}>Continue test</button><button type="button" className="primary-btn" onClick={() => submitQuiz(false)} disabled={busy}>{busy ? 'Submitting…' : 'Confirm submit'}</button></div>
          </section>
        </div>
      ) : null}
    </div>
  );
};

export default AssessmentCentrePage;
