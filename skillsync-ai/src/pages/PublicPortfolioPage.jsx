import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { getProfileImageUrl } from '../services/api';

const PublicPortfolioPage = () => {
  const { slug } = useParams();
  const [portfolio, setPortfolio] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/features/portfolio/public/${encodeURIComponent(slug)}`)
      .then(({ data }) => setPortfolio(data.portfolio))
      .catch((requestError) => setError(requestError.response?.data?.message || 'Could not load this portfolio.'));
  }, [slug]);

  if (error) return <main className="public-portfolio"><p className="error-message">{error}</p><Link to="/">Back to SkillSync AI</Link></main>;
  if (!portfolio) return <main className="public-portfolio"><p>Loading portfolio…</p></main>;

  return (
    <main className="public-portfolio">
      <Link to="/" className="brand-wrap"><span className="brand-mark">S</span>SkillSync AI</Link>
      <section className="panel-card public-hero">
        {portfolio.profileImage ? <img className="public-avatar" src={getProfileImageUrl(portfolio.profileImage)} alt="" /> : null}
        <span className="eyebrow">Student portfolio</span>
        <h1>{portfolio.name}</h1>
        <h2>{portfolio.headline}</h2>
        <p>{portfolio.bio}</p>
        <h3>Skills</h3><div className="chip-list">{portfolio.skills.map((skill) => <span className="chip" key={skill}>{skill}</span>)}</div>
      </section>
      <section className="portfolio-public-grid">
        {portfolio.projects.map((project) => (
          <article className="panel-card" key={project._id || project.name}>
            <h3>{project.name}</h3><p>{project.description}</p>
            <div className="chip-list">{project.technologies.map((technology) => <span className="chip" key={technology}>{technology}</span>)}</div>
            {project.url ? <a href={project.url} target="_blank" rel="noreferrer">View project ↗</a> : null}
          </article>
        ))}
      </section>
      {portfolio.achievements.length ? <section className="panel-card"><h3>Achievements</h3><ul>{portfolio.achievements.map((achievement) => <li key={achievement}>{achievement}</li>)}</ul></section> : null}
    </main>
  );
};

export default PublicPortfolioPage;
