import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';

const CareerRecommendationsPage = () => {
  const [recommendations, setRecommendations] = useState([]);
  const [saved, setSaved] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingCareer, setSavingCareer] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const careerAliases = { 'AI Engineer': 'AI/ML Engineer', 'UI/UX Designer': 'UX/UI Designer' };

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [careerResponse, savedResponse] = await Promise.all([
        api.get('/recommendations/career'),
        api.get('/features/careers/saved'),
      ]);
      setRecommendations(careerResponse.data.recommendations || []);
      setSaved(savedResponse.data.recommendations || []);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not load career recommendations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/recommendations/career'),
      api.get('/features/careers/saved'),
    ]).then(([careerResponse, savedResponse]) => {
      if (!active) return;
      setRecommendations(careerResponse.data.recommendations || []);
      setSaved(savedResponse.data.recommendations || []);
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.message || 'Could not load career recommendations.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const saveCareer = async (career) => {
    setSavingCareer(career);
    setMessage('');
    setError('');
    try {
      const { data } = await api.post('/features/careers/saved', { career });
      setSaved((previous) => [
        data.recommendation,
        ...previous.filter((item) => item.recommendedCareer !== data.recommendation.recommendedCareer),
      ]);
      setMessage(`${career} saved to your profile.`);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not save this career.');
    } finally {
      setSavingCareer('');
    }
  };

  const savedTitles = new Set(saved.map((item) => item.recommendedCareer));

  return (
    <div className="page-shell">
      <div className="page-header">
        <div><span className="eyebrow">Career recommendations</span><h2>Best-fit paths based on your profile</h2></div>
        <button type="button" className="secondary-btn" onClick={load} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh matches'}</button>
      </div>
      {error ? <p className="error-message" role="alert">{error}</p> : null}
      {message ? <p className="success-message" role="status">{message}</p> : null}
      {loading ? <div className="loading-box">Matching skills to career paths…</div> : (
        <div className="recommendation-list">
          {recommendations.map((item) => (
            <article key={item.recommendedCareer} className="panel-card recommendation-card">
              <div className="recommendation-header"><h3>{item.recommendedCareer}</h3><span>{item.matchScore}% match</span></div>
              <p>{item.description}</p>
              <p className="recommendation-score-note">Match score uses your recorded skills, selected interests, preferred career and learning goals. It is a profile signal, not a hiring prediction.</p>
              <div className="recommendation-breakdown">
                <span>Skills {item.matchBreakdown?.skillCoverage || 0}%</span>
                <span>Domain {item.matchBreakdown?.domainAlignment || 0}%</span>
                <span>Interests & goals {item.matchBreakdown?.interestsAndGoals || 0}%</span>
                <span>Preferred role {item.matchBreakdown?.preferredCareer || 0}%</span>
                <span>Learning goals {item.matchBreakdown?.desiredSkills || 0}%</span>
                <span>Education context {item.matchBreakdown?.educationContext || 0}%</span>
              </div>
              <p className="recommendation-domain-label">{item.domain}</p>
              <div className="recommendation-details">
                <div><h4>Matching skills</h4><ul>{(item.matchingSkills || []).map((skill) => <li key={skill}>{skill}</li>)}</ul></div>
                <div><h4>Skills to develop</h4><ul>{(item.missingSkills || []).map((skill) => <li key={skill}>{skill}</li>)}</ul></div>
              </div>
              {item.qualifications ? <p className="recommendation-requirements"><strong>Typical preparation:</strong> {item.qualifications}</p> : null}
              {item.licensingRequirements ? <p className="recommendation-requirements"><strong>Licensing:</strong> {item.licensingRequirements}</p> : null}
              <button type="button" className={(savedTitles.has(item.recommendedCareer) || savedTitles.has(careerAliases[item.recommendedCareer])) ? 'secondary-btn' : 'primary-btn'} onClick={() => saveCareer(item.recommendedCareer)} disabled={savingCareer === item.recommendedCareer || savedTitles.has(item.recommendedCareer) || savedTitles.has(careerAliases[item.recommendedCareer])}>
                {savingCareer === item.recommendedCareer ? 'Saving…' : (savedTitles.has(item.recommendedCareer) || savedTitles.has(careerAliases[item.recommendedCareer])) ? 'Saved to profile' : 'Save career path'}
              </button>
            </article>
          ))}
          {!recommendations.length ? <div className="panel-card"><p>No profile-based matches are available yet. <Link to="/skills">Add saved skills</Link> or <Link to="/onboarding">set career goals</Link> to get relevant matches.</p></div> : null}
        </div>
      )}
    </div>
  );
};

export default CareerRecommendationsPage;
