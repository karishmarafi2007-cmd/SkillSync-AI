import { useEffect, useState } from 'react';
import api from '../services/api';

const JobsPage = () => {
  const [jobs, setJobs] = useState([]);
  const [source, setSource] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadJobs = async () => {
      try {
        const { data } = await api.get('/features/jobs');
        setJobs(data.jobs || []);
        setSource(data.liveListings ? 'live' : 'role');
      } catch (requestError) {
        setError(requestError.response?.data?.message || 'Could not load role recommendations.');
      } finally {
        setLoading(false);
      }
    };
    loadJobs();
  }, []);

  return (
    <div className="page-shell">
      <div className="page-header">
        <div><span className="eyebrow">Career matches</span><h2>Explore roles aligned with your skills</h2></div>
      </div>
      <div className="panel-card form-card">
        <p className="info-message">{source === 'live'
          ? 'These openings are matched to your skill profile.'
          : 'Role profiles are matched to your skills and interests. These are career pathways, not live job vacancies.'}</p>
        {error ? <p className="error-message" role="alert">{error}</p> : null}
        {loading ? <div className="loading-box">Matching your skills to roles…</div> : (
          <div className="recommendation-list">
            {jobs.map((job) => (
              <article className="panel-card recommendation-card" key={job.role}>
                <div className="recommendation-header"><h3>{job.role}</h3><span>{job.matchScore}% match</span></div>
                <p>{job.description}</p>
                <div className="recommendation-details">
                  <div><h4>Required skills</h4><div className="chip-list">{job.requiredSkills.map((skill) => <span className={job.matchingSkills.includes(skill) ? 'chip selected' : 'chip'} key={skill}>{skill}</span>)}</div></div>
                  <div><h4>Still to build</h4><div className="chip-list">{job.missingSkills.length ? job.missingSkills.map((skill) => <span className="chip" key={skill}>{skill}</span>) : <span>All mapped skills present</span>}</div></div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default JobsPage;
