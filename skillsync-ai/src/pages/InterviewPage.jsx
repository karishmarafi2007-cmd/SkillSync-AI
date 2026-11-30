import { useEffect, useState } from 'react';
import api from '../services/api';

const InterviewPage = () => {
  const [roles, setRoles] = useState([]);
  const [role, setRole] = useState('');
  const [questions, setQuestions] = useState([]);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [aiConfigured, setAIConfigured] = useState(false);
  const [aiStatusError, setAIStatusError] = useState('');
  const [history, setHistory] = useState([]);
  const [historyError, setHistoryError] = useState('');
  const [evaluation, setEvaluation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([api.get('/users/profile'), api.get('/features/jobs')])
      .then(([{ data: profile }, { data: jobData }]) => {
        if (!active) return;
        const availableRoles = [...new Set((jobData.jobs || []).map((job) => job.role).filter(Boolean))];
        const preferredCareer = profile.preferredCareer?.trim();
        if (preferredCareer && !availableRoles.includes(preferredCareer)) availableRoles.unshift(preferredCareer);
        setRoles(availableRoles);
        setError('');
        if (preferredCareer) {
          setLoading(true);
          setRole(preferredCareer);
        } else {
          setLoading(false);
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.response?.data?.message || 'Could not load career roles.');
          setLoading(false);
        }
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    api.get('/features/ai/status')
      .then(({ data }) => setAIConfigured(data.features.interviewEvaluation))
      .catch((requestError) => {
        setAIConfigured(false);
        setAIStatusError(requestError.response?.data?.message || 'Could not verify AI provider status.');
      });
  }, []);

  useEffect(() => {
    api.get('/features/interview/history')
      .then(({ data }) => setHistory(data.sessions || []))
      .catch((requestError) => setHistoryError(requestError.response?.data?.message || 'Could not load interview history.'));
  }, []);

  useEffect(() => {
    let active = true;
    if (!role) return () => { active = false; };
    const timer = setTimeout(() => api.get('/features/interview/questions', { params: { role } })
      .then(({ data }) => {
        if (!active) return;
        setQuestions(data.questions);
        setQuestionIndex(0);
        setAnswer('');
        setEvaluation(null);
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || 'Could not load interview questions.');
      })
      .finally(() => { if (active) setLoading(false); }), 250);
    return () => { active = false; clearTimeout(timer); };
  }, [role]);

  const submitAnswer = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const { data } = await api.post('/features/interview/evaluate', {
        role,
        question: questions[questionIndex],
        answer,
      });
      setEvaluation(data.evaluation);
      setHistory((previous) => [data.evaluation, ...previous]);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not evaluate your answer.');
    } finally {
      setSubmitting(false);
    }
  };

  const nextQuestion = () => {
    setEvaluation(null);
    setAnswer('');
    setQuestionIndex((index) => (index + 1) % questions.length);
  };

  return (
    <div className="page-shell">
      <div className="page-header"><div><span className="eyebrow">Mock interview</span><h2>Practice role-specific interview answers</h2></div></div>
      <section className="panel-card form-card">
        <p>{aiConfigured ? 'Your answer will be evaluated by Gemini AI. Avoid sharing sensitive personal information.' : aiStatusError || 'Question practice is available. AI answer evaluation is disabled until a valid Gemini API key is configured on the backend.'}</p>
        <label>Target role<input list="interview-career-roles" value={role} maxLength="100" onChange={(event) => { const selectedRole = event.target.value; setQuestions([]); setLoading(Boolean(selectedRole)); setError(''); setRole(selectedRole); }} placeholder="Choose or enter a career role" />
          <datalist id="interview-career-roles">{roles.map((item) => <option key={item} value={item} />)}</datalist>
        </label>
        {error && !questions.length ? <p className="error-message" role="alert">{error}</p> : null}
        {!loading && !role ? <p>Choose or enter a target career to load practice questions.</p> : null}
        {loading ? <div className="loading-box">Loading interview…</div> : questions.length ? (
          <form onSubmit={submitAnswer}>
            <div className="question-card">
              <span>Question {questionIndex + 1} of {questions.length}</span>
              <h3>{questions[questionIndex]}</h3>
            </div>
            <label>Your answer<textarea rows="7" maxLength="3000" minLength="20" required value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="Structure your answer with a clear situation, actions, and outcome where relevant." /></label>
            {error ? <p className="error-message" role="alert">{error}</p> : null}
            <div className="button-row">
              <button className="primary-btn" type="submit" disabled={!aiConfigured || submitting || answer.trim().length < 20}>{submitting ? 'Evaluating…' : 'Evaluate with AI'}</button>
              <button className="secondary-btn" type="button" onClick={nextQuestion}>Next question</button>
            </div>
          </form>
        ) : null}
        {evaluation ? (
          <div className="interview-feedback">
            <div className="result-score"><span>AI score</span><strong>{evaluation.score}%</strong></div>
            <h3>Feedback</h3><p>{evaluation.feedback}</p>
            <h4>Strengths</h4><ul>{evaluation.strengths?.map((strength) => <li key={strength}>{strength}</li>)}</ul>
            <h4>Next improvement</h4><p>{evaluation.improvement}</p>
          </div>
        ) : null}
        <div className="interview-history">
          <h3>Recent interview evaluations</h3>
          {historyError ? <p className="error-message">{historyError}</p> : null}
          {history.length ? history.slice(0, 5).map((session) => (
            <div className="history-item" key={session._id || session.id}>
              <div><strong>{session.role}</strong><p>{session.question}</p></div>
              <span className="score-pill">{session.score}%</span>
            </div>
          )) : <p>AI interview evaluations you complete will appear here.</p>}
        </div>
      </section>
    </div>
  );
};

export default InterviewPage;
