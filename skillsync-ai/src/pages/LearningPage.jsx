import { useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const careers = [
  'Frontend Developer', 'Backend Developer', 'Full Stack Developer', 'AI Engineer',
  'Data Analyst', 'UI/UX Designer', 'Cybersecurity Analyst', 'Python Developer', 'Software Developer',
  'Accountant', 'Financial Analyst', 'Bookkeeper', 'Writer and Editor', 'Historian',
  'Research Assistant', 'Laboratory Technician', 'Environmental Scientist', 'Registered Nurse',
  'Healthcare Administrator', 'Public Health Specialist', 'Project Coordinator',
  'Human Resources Specialist', 'Operations Analyst', 'Civil Engineer', 'Mechanical Engineer',
  'Architect', 'Teacher', 'Instructional Designer', 'Hotel Manager', 'Tourism Coordinator',
  'Journalist', 'Public Relations Specialist', 'Graphic Designer', 'Agronomist',
  'Electrician', 'Chef', 'HVAC Technician',
];

const LearningPage = () => {
  const { user } = useAuth();
  const [career, setCareer] = useState(() => user?.preferredCareer || '');
  const [roadmap, setRoadmap] = useState({ missingSkills: [], roadmap: [] });
  const [loading, setLoading] = useState(true);
  const [busySkill, setBusySkill] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api.get('/features/learning/roadmap', { params: career ? { career } : {} })
      .then(({ data }) => { if (active) setRoadmap(data); })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || 'Could not load your learning roadmap.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [career]);

  const allItems = useMemo(() => roadmap.roadmap.flatMap((stage) => stage.items), [roadmap]);
  const completedCount = allItems.filter((item) => item.completed).length;
  const completion = allItems.length ? Math.round((completedCount / allItems.length) * 100) : 0;
  const selectedCareer = career || roadmap.career || '';

  const toggleProgress = async (stage, item) => {
    setBusySkill(item.skill);
    setError('');
    try {
      const { data } = await api.put('/features/learning/progress', {
        career: roadmap.career || career,
        skill: item.skill,
        level: stage.level,
        completed: !item.completed,
      });
      setRoadmap((previous) => ({
        ...previous,
        roadmap: previous.roadmap.map((section) => ({
          ...section,
          items: section.items.map((entry) => entry.skill === item.skill
            ? { ...entry, completed: data.progress.completed }
            : entry),
        })),
      }));
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not update learning progress.');
    } finally {
      setBusySkill('');
    }
  };

  return (
    <div className="page-shell">
      <div className="page-header">
        <div>
          <span className="eyebrow">Learning roadmap</span>
          <h2>Build practical skills for your goals</h2>
        </div>
      </div>

      <div className="panel-card form-card">
        <label>
          Target career
          <select value={selectedCareer} onChange={(event) => { setLoading(true); setError(''); setCareer(event.target.value); }}>
            {selectedCareer && !careers.includes(selectedCareer) ? <option value={selectedCareer}>{selectedCareer} · profile-based path</option> : null}
            {careers.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <div className="progress-overview">
          <div className="progress-copy"><strong>{completion}% complete</strong><span>{completedCount} of {allItems.length} learning items completed</span></div>
          <div className="progress-track"><div className="progress-fill" style={{ width: `${completion}%` }} /></div>
        </div>

        {error ? <p className="error-message" role="alert">{error}</p> : null}
        {loading ? <div className="loading-box">Building your roadmap…</div> : (
          <>
            <p>Career domain: {roadmap.careerDomain || 'Not specified'}</p>
            {roadmap.hasRoleSkillMap
              ? <p>Role-specific gaps: {roadmap.missingSkills.length ? roadmap.missingSkills.join(', ') : 'Your current skill list covers the mapped role requirements.'}</p>
              : <p>No standard skill map is configured for this custom career. This path uses your saved learning goals and assessment focus; it does not infer qualification requirements.</p>}
            {roadmap.assessmentFocusAreas?.length ? <p>Assessment focus areas: {roadmap.assessmentFocusAreas.join(', ')}</p> : null}
            <p className="roadmap-personalization">Plan based on your saved goals, skills, and latest assessment topics when available. Learning tasks use transparent domain-aware templates, not AI-generated content.</p>
            <div className="roadmap-stages">
              {roadmap.roadmap.map((stage) => (
                <section className="roadmap-stage" key={stage.level}>
                  <div className="stage-heading"><span className={`stage-dot ${stage.level.toLowerCase()}`} /><h3>{stage.level}</h3></div>
                  {stage.items.length ? stage.items.map((item) => (
                    <article className={`roadmap-item ${item.completed ? 'completed' : ''}`} key={item.skill}>
                      <div>
                        <strong>{item.skill}</strong>
                        <p>{item.completed ? 'Marked complete' : `Build practical ${item.level.toLowerCase()} capability in ${item.skill}.`}</p>
                        {item.resourceUrl ? <a href={item.resourceUrl} target="_blank" rel="noreferrer">Open curated learning resource ↗</a> : <span className="roadmap-no-resource">No curated external resource is configured for this skill yet.</span>}
                        <details className="roadmap-task-details">
                          <summary>Topics, practice and project</summary>
                          <p><strong>Topics:</strong> {(item.topics || []).join(' · ')}</p>
                          <p><strong>Practice:</strong> {(item.practiceQuestions || []).join(' ')}</p>
                          <p><strong>Mini-project:</strong> {item.miniProject}</p>
                          <p><strong>Assignment:</strong> {item.assignment}</p>
                          {item.preferredFormats?.length ? <p><strong>Preferred formats:</strong> {item.preferredFormats.join(', ')}</p> : null}
                        </details>
                      </div>
                      <button type="button" className={item.completed ? 'secondary-btn' : 'primary-btn'} onClick={() => toggleProgress(stage, item)} disabled={busySkill === item.skill}>
                        {busySkill === item.skill ? 'Saving…' : item.completed ? 'Mark incomplete' : 'Mark complete'}
                      </button>
                    </article>
                  )) : <p>No skills assigned to this level yet.</p>}
                </section>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default LearningPage;
