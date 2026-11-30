import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Compass, Search, Sparkles } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../services/api';
import learningCategories from '../data/learningCategories';
import './MobileHomePage.css';

const ExploreCategoriesPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get('category') || '';
  const [assessmentCategories, setAssessmentCategories] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api.get('/features/assessment/categories')
      .then(({ data }) => {
        if (active) setAssessmentCategories(data.categories || []);
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || 'Could not load assessment categories.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const selectedCategory = learningCategories.find((category) => category.id === selectedId);
  const matchingAssessments = useMemo(() => {
    const terms = selectedCategory?.domains || [];
    return assessmentCategories.filter((assessment) => {
      const domainMatches = !terms.length || terms.some((domain) => (assessment.domains || []).includes(domain));
      const textMatches = !query.trim()
        || assessment.name.toLowerCase().includes(query.trim().toLowerCase())
        || (assessment.domains || []).some((domain) => domain.toLowerCase().includes(query.trim().toLowerCase()));
      return domainMatches && textMatches;
    });
  }, [assessmentCategories, query, selectedCategory]);

  if (loading) return <div className="mobile-home-loading" role="status"><span className="mobile-home-spinner" />Loading categories…</div>;

  return (
    <main className="mobile-home-shell mobile-categories-shell">
      <header className="mobile-categories-header">
        <span className="mobile-home-eyebrow"><Compass size={14} /> FIND YOUR NEXT SKILL</span>
        <h1>Explore categories</h1>
        <p>Browse assessments connected to your interests, education, and career direction.</p>
      </header>

      <div className="mobile-category-grid">
        {learningCategories.map(({ id, label, icon: Icon, description }) => (
          <button
            key={id}
            type="button"
            className={`mobile-category-tile${selectedId === id ? ' selected' : ''}`}
            onClick={() => setSearchParams(selectedId === id ? {} : { category: id })}
            aria-pressed={selectedId === id}
          >
            <span className="mobile-home-card-icon"><Icon size={20} /></span>
            <strong>{label}</strong>
            <small>{description}</small>
          </button>
        ))}
      </div>

      {selectedCategory ? (
        <section className="mobile-home-section mobile-category-results">
          <div className="mobile-home-section-heading">
            <div><span className="mobile-home-kicker">ASSESSMENTS</span><h2>{selectedCategory.label}</h2></div>
            <button type="button" className="mobile-category-clear" onClick={() => setSearchParams({})}>Clear</button>
          </div>
          <label className="mobile-home-search">
            <Search size={18} aria-hidden="true" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter tests in this category" aria-label="Filter tests" />
          </label>
          {error ? <p className="mobile-category-error" role="alert">{error}</p> : null}
          {matchingAssessments.length ? (
            <div className="mobile-category-assessment-list">
              {matchingAssessments.map((assessment) => (
                <article key={assessment.name}>
                  <span className="mobile-home-card-icon"><Sparkles size={18} /></span>
                  <div><strong>{assessment.name}</strong><small>{assessment.domains?.join(' · ') || 'All backgrounds'}</small><small>{assessment.recommendationReason || 'Available in the assessment centre'}</small></div>
                  <Link to={`/assessment?category=${encodeURIComponent(assessment.name)}`} aria-label={`Open ${assessment.name} assessment`}><ArrowRight size={17} /></Link>
                </article>
              ))}
            </div>
          ) : <div className="mobile-home-empty-card"><strong>No assessment is mapped to this category yet</strong><p>Browse all available skill assessments or check back as your profile evolves.</p><Link to="/assessment">Browse assessments <ArrowRight size={14} /></Link></div>}
        </section>
      ) : (
        <section className="mobile-category-discovery">
          <Sparkles size={18} />
          <p>Select a category to see assessments connected to it.</p>
          <Link to="/assessment">Open assessment centre <ArrowRight size={14} /></Link>
        </section>
      )}
    </main>
  );
};

export default ExploreCategoriesPage;
