import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';

const AnalysisPage = () => {
  const [skills, setSkills] = useState([]);
  const [interests, setInterests] = useState([]);
  const [careerOptions, setCareerOptions] = useState([]);
  const [selectedCareer, setSelectedCareer] = useState('');
  const [result, setResult] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/users/profile'),
      api.get('/skills'),
      api.get('/features/jobs'),
    ]).then(([profileResponse, skillsResponse, jobsResponse]) => {
      if (!active) return;
      const profile = profileResponse.data;
      const savedSkills = skillsResponse.data || [];
      const options = [...new Set([
        profile.preferredCareer,
        ...(jobsResponse.data.jobs || []).map((job) => job.role),
      ].filter((career) => typeof career === 'string' && career.trim()))];
      setSkills(savedSkills);
      setInterests(profile.interests || []);
      setCareerOptions(options);
      setSelectedCareer(profile.preferredCareer || '');
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.message || 'Could not load your saved career profile.');
    }).finally(() => {
      if (active) setLoadingProfile(false);
    });
    return () => { active = false; };
  }, []);

  const analyze = async () => {
    if (!selectedCareer) {
      setError('Choose a target career before starting the analysis.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const { data } = await api.post('/analysis/skills', { selectedCareer });
      setResult(data.analysis);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not analyze your saved skill profile.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-shell">
      <div className="page-header">
        <div>
          <span className="eyebrow">Skill profile analysis</span>
          <h2>Review strengths and gaps</h2>
        </div>
      </div>

      <div className="panel-card form-card">
        <p>Analysis uses your saved skills, recorded proficiency, interests, and selected career. It does not create skills or proficiency levels for you.</p>
        {loadingProfile ? <div className="loading-box" role="status">Loading your saved career profile…</div> : (
          <>
            <label>
              Target career
              <select value={selectedCareer} onChange={(event) => { setSelectedCareer(event.target.value); setResult(null); }}>
                <option value="">Choose a career path</option>
                {careerOptions.map((career) => <option key={career}>{career}</option>)}
              </select>
            </label>

            <section className="analysis-profile-snapshot" aria-label="Saved profile data">
              <h3>Current profile</h3>
              <p><strong>Interests:</strong> {interests.length ? interests.join(', ') : 'None saved'}</p>
              {skills.length ? (
                <div className="chip-list">
                  {skills.map((skill) => (
                    <span className="chip" key={skill.id || skill._id || skill.name}>
                      {skill.name} · {skill.proficiency || 'Unassessed'}
                    </span>
                  ))}
                </div>
              ) : (
                <p>No skills are saved yet. <Link to="/skills">Add skills to your profile</Link> before analyzing.</p>
              )}
            </section>

            {error ? <p className="error-message" role="alert">{error}</p> : null}
            <button className="primary-btn" type="button" onClick={analyze} disabled={loading || !selectedCareer}>
              {loading ? 'Analyzing…' : 'Analyze saved profile'}
            </button>
          </>
        )}

        {result ? (
          <>
            <p className="provider-status">
              {result.analysisProvider === 'gemini-plus-rules'
                ? 'Gemini provides qualitative guidance; mapped-skill coverage is calculated from your saved profile.'
                : 'Analysis provider: transparent role-skill rules. Configure Gemini on the backend for additional qualitative guidance.'}
            </p>
            {result.aiRecommendations?.length ? (
              <div className="panel-card analysis-guidance">
                <h3>AI guidance</h3>
                <ul>{result.aiRecommendations.map((item) => <li key={item}>{item}</li>)}</ul>
              </div>
            ) : null}
            <div className="analysis-grid">
              <div className="mini-card">
                <h3>Recorded strengths</h3>
                <ul>{result.strongSkills?.map((item) => <li key={item}>{item}</li>)}</ul>
                {!result.strongSkills?.length ? <p>No skills are recorded above beginner proficiency.</p> : null}
              </div>
              <div className="mini-card">
                <h3>Skills to improve</h3>
                <ul>{result.weakSkills?.map((item) => <li key={item}>{item}</li>)}</ul>
                {!result.weakSkills?.length ? <p>No saved skills are marked beginner level.</p> : null}
              </div>
              <div className="mini-card">
                <h3>Missing role skills</h3>
                <ul>{result.missingSkills?.map((item) => <li key={item}>{item}</li>)}</ul>
                {!result.missingSkills?.length ? <p>No mapped role skills are missing from your profile.</p> : null}
              </div>
              <div className="mini-card">
                <h3>Mapped skill coverage</h3>
                <p>{result.careerReadiness}</p>
                <small>This is profile coverage, not an assessment score or hiring prediction.</small>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
};

export default AnalysisPage;
