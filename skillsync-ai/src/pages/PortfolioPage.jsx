import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';

const emptyProject = { name: '', description: '', technologies: '', url: '' };

const PortfolioPage = () => {
  const [portfolio, setPortfolio] = useState({ headline: '', bio: '', skills: [], projects: [], achievements: [], isPublic: false, slug: '' });
  const [skillsText, setSkillsText] = useState('');
  const [achievementsText, setAchievementsText] = useState('');
  const [projectDraft, setProjectDraft] = useState(emptyProject);
  const [aiConfigured, setAIConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const loadPortfolio = async () => {
      try {
        const [portfolioResponse, statusResponse] = await Promise.all([
          api.get('/features/portfolio'),
          api.get('/features/ai/status'),
        ]);
        const value = portfolioResponse.data.portfolio;
        setPortfolio({
          headline: value.headline || '',
          bio: value.bio || '',
          skills: value.skills || [],
          projects: (value.projects || []).map((project) => ({ ...project, technologies: project.technologies || [] })),
          achievements: value.achievements || [],
          isPublic: Boolean(value.isPublic),
          slug: value.slug,
        });
        setSkillsText((value.skills || []).join(', '));
        setAchievementsText((value.achievements || []).join('\n'));
        setAIConfigured(statusResponse.data.features.portfolioCopy);
      } catch (requestError) {
        setError(requestError.response?.data?.message || 'Could not load your portfolio.');
      } finally {
        setLoading(false);
      }
    };
    loadPortfolio();
  }, []);

  const addProject = () => {
    if (!projectDraft.name.trim()) {
      setError('Enter a project name before adding it.');
      return;
    }
    setPortfolio((previous) => ({
      ...previous,
      projects: [...previous.projects, {
        name: projectDraft.name.trim(),
        description: projectDraft.description.trim(),
        technologies: projectDraft.technologies.split(',').map((item) => item.trim()).filter(Boolean),
        url: projectDraft.url.trim(),
      }],
    }));
    setProjectDraft(emptyProject);
    setError('');
  };

  const savePortfolio = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const payload = {
        ...portfolio,
        skills: skillsText.split(',').map((item) => item.trim()).filter(Boolean),
        achievements: achievementsText.split('\n').map((item) => item.trim()).filter(Boolean),
        projects: portfolio.projects.map((project) => ({
          ...project,
          technologies: Array.isArray(project.technologies) ? project.technologies : [],
        })),
      };
      const { data } = await api.put('/features/portfolio', payload);
      setPortfolio((previous) => ({ ...previous, ...data.portfolio }));
      setMessage('Portfolio saved.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not save your portfolio.');
    } finally {
      setSaving(false);
    }
  };

  const generateBio = async () => {
    setGenerating(true);
    setError('');
    setMessage('');
    try {
      const projects = portfolio.projects.map((project) => ({
        ...project,
        technologies: Array.isArray(project.technologies) ? project.technologies : [],
      }));
      const { data } = await api.post('/features/portfolio/generate', {
        headline: portfolio.headline,
        projects,
      });
      setPortfolio((previous) => ({ ...previous, bio: data.bio }));
      setMessage('AI-generated bio added. Review it before saving.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not generate portfolio copy.');
    } finally {
      setGenerating(false);
    }
  };

  if (loading) return <div className="page-shell"><div className="loading-box">Loading portfolio…</div></div>;

  const publicUrl = `${window.location.origin}/p/${portfolio.slug}`;

  return (
    <div className="page-shell">
      <div className="page-header"><div><span className="eyebrow">Portfolio builder</span><h2>Showcase your work and achievements</h2></div></div>
      {error ? <p className="error-message" role="alert">{error}</p> : null}
      {message ? <p className="success-message" role="status">{message}</p> : null}
      <form className="panel-card form-card portfolio-form" onSubmit={savePortfolio}>
        <label>Professional headline<input maxLength="140" value={portfolio.headline} onChange={(event) => setPortfolio({ ...portfolio, headline: event.target.value })} placeholder="e.g. Frontend developer focused on accessible web apps" /></label>
        <label>About me<textarea rows="5" maxLength="1500" value={portfolio.bio} onChange={(event) => setPortfolio({ ...portfolio, bio: event.target.value })} placeholder="Summarize your focus, skills, and the kind of work you want to do." /></label>
        <button className="secondary-btn" type="button" onClick={generateBio} disabled={!aiConfigured || generating}>
          {generating ? 'Generating…' : aiConfigured ? 'Generate bio with Gemini' : 'AI bio unavailable — configure Gemini'}
        </button>
        <label>Skills (comma separated)<input value={skillsText} onChange={(event) => setSkillsText(event.target.value)} placeholder="React, JavaScript, CSS" /></label>

        <div className="portfolio-projects">
          <h3>Projects</h3>
          {portfolio.projects.map((project, index) => (
            <article className="project-editor" key={`${project.name}-${index}`}>
              <div><strong>{project.name}</strong><p>{project.description}</p><small>{(project.technologies || []).join(', ')}</small></div>
              <button type="button" className="text-button" onClick={() => setPortfolio((previous) => ({ ...previous, projects: previous.projects.filter((_, itemIndex) => itemIndex !== index) }))}>Remove</button>
            </article>
          ))}
          <div className="form-grid">
            <label>Project name<input maxLength="100" value={projectDraft.name} onChange={(event) => setProjectDraft({ ...projectDraft, name: event.target.value })} /></label>
            <label>Project link<input type="url" value={projectDraft.url} onChange={(event) => setProjectDraft({ ...projectDraft, url: event.target.value })} placeholder="https://…" /></label>
            <label className="full-width">Description<textarea rows="3" maxLength="1000" value={projectDraft.description} onChange={(event) => setProjectDraft({ ...projectDraft, description: event.target.value })} /></label>
            <label className="full-width">Technologies (comma separated)<input value={projectDraft.technologies} onChange={(event) => setProjectDraft({ ...projectDraft, technologies: event.target.value })} /></label>
          </div>
          <button type="button" className="secondary-btn" onClick={addProject}>Add project</button>
        </div>

        <label>Achievements (one per line)<textarea rows="4" maxLength="2000" value={achievementsText} onChange={(event) => setAchievementsText(event.target.value)} /></label>
        <label className="toggle-row"><input type="checkbox" checked={portfolio.isPublic} onChange={(event) => setPortfolio({ ...portfolio, isPublic: event.target.checked })} /> Make my portfolio publicly viewable</label>
        {portfolio.isPublic ? <p>Public link: <a href={publicUrl} target="_blank" rel="noreferrer">{publicUrl}</a></p> : <p>Your portfolio is private until you enable public viewing.</p>}
        <button className="primary-btn" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save portfolio'}</button>
      </form>
      {portfolio.isPublic ? <p className="portfolio-preview-link"><Link to={`/p/${portfolio.slug}`}>Preview public portfolio</Link></p> : null}
    </div>
  );
};

export default PortfolioPage;
