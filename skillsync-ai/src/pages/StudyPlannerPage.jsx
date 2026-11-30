import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CalendarDays, CheckCircle2, Clock3, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../services/api';

const today = () => new Date().toISOString().slice(0, 10);

const StudyPlannerPage = () => {
  const [date, setDate] = useState(today);
  const [plan, setPlan] = useState({ tasks: [], availableMinutes: 0, plannedMinutes: 0 });
  const [loading, setLoading] = useState(true);
  const [busySkill, setBusySkill] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api.get('/features/study-plan', { params: { date } })
      .then(({ data }) => { if (active) setPlan(data); })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || 'Could not load your daily study plan.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [date]);

  const completedTasks = useMemo(() => plan.tasks.filter((task) => task.completed).length, [plan.tasks]);

  const changeDate = (event) => {
    setDate(event.target.value);
    setLoading(true);
    setError('');
  };

  const toggleTask = async (task) => {
    setBusySkill(task.skill);
    setError('');
    try {
      const { data } = await api.put('/features/study-plan', {
        date,
        skill: task.skill,
        completed: !task.completed,
      });
      setPlan((previous) => ({
        ...previous,
        tasks: previous.tasks.map((item) => item.skill === task.skill ? data.task : item),
      }));
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not update this study task.');
    } finally {
      setBusySkill('');
    }
  };

  return (
    <div className="page-shell study-planner-page">
      <header className="page-header">
        <div><span className="eyebrow">Daily study planner</span><h2>Make room for steady progress</h2></div>
      </header>

      <section className="panel-card form-card study-plan-card">
        <div className="study-plan-heading">
          <div><span className="study-plan-icon"><CalendarDays size={20} /></span><div><h3>Your focused study plan</h3><p>Tasks are selected from your saved career goals and current skill profile.</p></div></div>
          <label className="study-plan-date">Plan date<input type="date" value={date} onChange={changeDate} /></label>
        </div>

        <div className="study-plan-summary">
          <div><Clock3 size={16} /><span>Daily time available</span><strong>{plan.availableMinutes || 0} min</strong></div>
          <div><CheckCircle2 size={16} /><span>Tasks completed</span><strong>{completedTasks}/{plan.tasks.length}</strong></div>
          <div><Sparkles size={16} /><span>Planned study time</span><strong>{plan.plannedMinutes || 0} min</strong></div>
        </div>

        <p className="study-plan-source">This is a profile-based study plan, not AI-generated content. Adjust your career goals to change future plans.</p>
        {error ? <p className="error-message" role="alert">{error}</p> : null}
        {loading ? <div className="loading-box" role="status">Loading your saved study plan…</div> : (
          plan.tasks.length ? (
            <div className="study-task-list">
              {plan.tasks.map((task) => (
                <article className={`study-task${task.completed ? ' completed' : ''}`} key={task.id || task.skill}>
                  <span className="study-task-check">{task.completed ? <CheckCircle2 size={19} /> : <Clock3 size={18} />}</span>
                  <div className="study-task-copy"><strong>{task.title}</strong><p>{task.skill} · {task.durationMinutes} minutes</p>{task.completedAt ? <small>Completed {new Date(task.completedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</small> : null}</div>
                  <button type="button" className={task.completed ? 'secondary-btn' : 'primary-btn'} onClick={() => toggleTask(task)} disabled={busySkill === task.skill}>
                    {busySkill === task.skill ? 'Saving…' : task.completed ? 'Undo' : 'Mark complete'}
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <div className="study-plan-empty"><Sparkles size={22} /><strong>No study tasks scheduled</strong><p>Add a career goal or skills you want to learn to create a focused plan.</p><Link className="dashboard-text-link" to="/onboarding">Update career goals <ArrowRight size={15} /></Link></div>
          )
        )}
      </section>
    </div>
  );
};

export default StudyPlannerPage;
