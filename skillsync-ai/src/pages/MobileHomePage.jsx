import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Bell, BookOpenCheck, BriefcaseBusiness, ChevronRight, Clock3, Search, Sparkles, Target, TrendingUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api, { getProfileImageUrl } from '../services/api';
import learningCategories from '../data/learningCategories';
import { getRecentPages, recentPagesChangeEvent } from '../services/recentPages';
import './MobileHomePage.css';

const requestMessage = (error) => error.response?.data?.message || error.message || 'Could not load your learning home.';
const getRoadmapItems = (roadmap = []) => roadmap.flatMap((stage) => stage.items || []);

const MobileHomePage = () => {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [assessmentCategories, setAssessmentCategories] = useState([]);
  const [roadmapItems, setRoadmapItems] = useState([]);
  const [studyTasks, setStudyTasks] = useState([]);
  const [recentPages, setRecentPages] = useState(getRecentPages);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/dashboard/overview'),
      api.get('/features/assessment/categories'),
      api.get('/features/learning/roadmap'),
      api.get('/features/study-plan'),
    ]).then(([dashboardResponse, categoryResponse, roadmapResponse, planResponse]) => {
      if (!active) return;
      setDashboard(dashboardResponse.data);
      setAssessmentCategories(categoryResponse.data.categories || []);
      setRoadmapItems(getRoadmapItems(roadmapResponse.data.roadmap));
      setStudyTasks(planResponse.data.tasks || []);
    }).catch((requestError) => {
      if (active) setError(requestMessage(requestError));
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => { active = false; };
  }, []);

  useEffect(() => {
    const updateRecentPages = () => setRecentPages(getRecentPages());
    window.addEventListener(recentPagesChangeEvent, updateRecentPages);
    return () => window.removeEventListener(recentPagesChangeEvent, updateRecentPages);
  }, []);

  const recommendedCareers = useMemo(() => dashboard?.careerMatches || [], [dashboard]);
  const recommendedTests = assessmentCategories.filter((item) => item.recommended).slice(0, 6);
  const nextLearningItems = roadmapItems.filter((item) => !item.completed).slice(0, 5);
  const unfinishedTasks = studyTasks.filter((task) => !task.completed);
  const searchResults = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];

    const categoryResults = learningCategories
      .filter((category) => category.label.toLowerCase().includes(needle))
      .map((category) => ({ label: category.label, detail: 'Learning category', to: `/categories?category=${category.id}` }));
    const assessmentResults = assessmentCategories
      .filter((category) => category.name.toLowerCase().includes(needle))
      .map((category) => ({ label: category.name, detail: 'Skill assessment', to: `/assessment?category=${encodeURIComponent(category.name)}` }));
    const careerResults = recommendedCareers
      .filter((career) => career.title.toLowerCase().includes(needle) || career.domain.toLowerCase().includes(needle))
      .map((career) => ({ label: career.title, detail: career.domain, to: '/careers' }));
    const profileSkillNames = [
      ...(dashboard?.featuredSkillLevels || []).map((skill) => skill.name),
      ...(user?.desiredSkills || []),
      ...(user?.interests || []),
    ];
    const profileSkillResults = [...new Set(profileSkillNames)]
      .filter((skill) => skill.toLowerCase().includes(needle))
      .map((skill) => ({ label: skill, detail: 'Saved profile skill or interest', to: '/skills' }));
    const skillResults = roadmapItems
      .filter((item) => item.skill.toLowerCase().includes(needle))
      .map((item) => ({ label: item.skill, detail: `${item.level} learning path`, to: '/learning' }));

    return [...categoryResults, ...assessmentResults, ...careerResults, ...profileSkillResults, ...skillResults]
      .filter((item, index, list) => list.findIndex((candidate) => candidate.label === item.label) === index)
      .slice(0, 7);
  }, [assessmentCategories, dashboard, query, recommendedCareers, roadmapItems, user]);

  if (loading) {
    return <div className="mobile-home-loading" role="status"><span className="mobile-home-spinner" />Loading your learning home…</div>;
  }

  if (error) {
    return (
      <main className="mobile-home-shell">
        <div className="mobile-home-error" role="alert">
          <strong>Your learning home could not load.</strong>
          <p>{error}</p>
          <button type="button" onClick={() => window.location.reload()}>Try again</button>
        </div>
      </main>
    );
  }

  const displayName = user?.name?.trim().split(/\s+/)[0] || 'Learner';
  const profileImage = getProfileImageUrl(user?.profileImage);

  return (
    <main className="mobile-home-shell">
      <header className="mobile-home-header">
        <Link className="mobile-home-brand" to="/home" aria-label="SkillSync AI home">
          <span className="mobile-home-brand-mark">S</span>
          <span>SkillSync <strong>AI</strong></span>
        </Link>
        <div className="mobile-home-header-actions">
          <Link className="mobile-home-icon-button" to="/study-planner" aria-label={`Study planner${unfinishedTasks.length ? `, ${unfinishedTasks.length} tasks remaining` : ''}`}>
            <Bell size={20} />
            {unfinishedTasks.length > 0 ? <span className="mobile-home-notice-count">{unfinishedTasks.length > 9 ? '9+' : unfinishedTasks.length}</span> : null}
          </Link>
          <Link className="mobile-home-profile-button" to="/profile" aria-label="Open profile">
            {profileImage ? <img src={profileImage} alt="" /> : <span>{displayName.charAt(0).toUpperCase()}</span>}
          </Link>
        </div>
      </header>

      <section className="mobile-home-welcome">
        <div>
          <span className="mobile-home-eyebrow"><Sparkles size={14} /> YOUR SKILLS, YOUR NEXT STEP</span>
          <h1>Welcome back, {displayName}</h1>
          <p>Explore learning and career paths shaped by your saved profile and progress.</p>
        </div>
        <Link to="/dashboard" className="mobile-home-progress">
          <span><TrendingUp size={18} /></span>
          <strong>{dashboard?.learningProgress ?? 0}%</strong>
          <small>learning progress</small>
        </Link>
      </section>

      <div className="mobile-home-search-wrap">
        <label className="mobile-home-search">
          <Search size={19} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search skills, tests, careers…"
            aria-label="Search skills, courses, careers, and assessments"
          />
          {query ? <button type="button" onClick={() => setQuery('')} aria-label="Clear search">×</button> : null}
        </label>
        {query.trim() ? (
          <div className="mobile-home-search-results" role="listbox" aria-label="Search results">
            {searchResults.length ? searchResults.map((item) => (
              <Link key={`${item.detail}-${item.label}`} to={item.to} onClick={() => setQuery('')}>
                <span><strong>{item.label}</strong><small>{item.detail}</small></span><ChevronRight size={17} />
              </Link>
            )) : <p>No matching saved skills, assessments, or recommendations.</p>}
          </div>
        ) : null}
      </div>

      <section className="mobile-home-section mobile-home-categories">
        <div className="mobile-home-section-heading">
          <div><span className="mobile-home-kicker">EXPLORE</span><h2>Explore categories</h2></div>
          <Link to="/categories">See all <ArrowRight size={15} /></Link>
        </div>
        <div className="mobile-home-category-strip">
          {learningCategories.slice(0, 8).map(({ id, label, icon: Icon }) => (
            <Link to={`/categories?category=${id}`} key={id} className="mobile-home-category">
              <span><Icon size={20} /></span><small>{label}</small>
            </Link>
          ))}
        </div>
      </section>

      <section className="mobile-home-section">
        <div className="mobile-home-section-heading">
          <div><span className="mobile-home-kicker">PROFILE-BASED</span><h2>Recommended for you</h2></div>
          <Link to="/careers">Explore <ArrowRight size={15} /></Link>
        </div>
        {recommendedCareers.length ? (
          <div className="mobile-home-card-strip">
            {recommendedCareers.slice(0, 5).map((career) => (
              <article className="mobile-home-career-card" key={career.title}>
                <span className="mobile-home-card-icon"><BriefcaseBusiness size={19} /></span>
                <small>{career.domain}</small>
                <h3>{career.title}</h3>
                <p>{career.description}</p>
                <Link to="/careers">View career path <ArrowRight size={14} /></Link>
              </article>
            ))}
          </div>
        ) : (
          <div className="mobile-home-empty-card"><strong>Recommendations start with your profile</strong><p>Add your interests and career goals to see relevant paths.</p><Link to="/onboarding">Update career goals <ArrowRight size={14} /></Link></div>
        )}
      </section>

      <section className="mobile-home-section">
        <div className="mobile-home-section-heading">
          <div><span className="mobile-home-kicker">PRACTICE</span><h2>Daily quizzes</h2></div>
          <Link to="/assessment">All tests <ArrowRight size={15} /></Link>
        </div>
        {recommendedTests.length ? (
          <div className="mobile-home-card-strip">
            {recommendedTests.map((category) => (
              <Link className="mobile-home-test-card" to={`/assessment?category=${encodeURIComponent(category.name)}`} key={category.name}>
                <span className="mobile-home-card-icon"><Target size={19} /></span>
                <span className="mobile-home-test-label">SKILL ASSESSMENT</span>
                <strong>{category.name}</strong>
                <small>{category.recommendationReason || 'Recommended from your profile'}</small>
                <span className="mobile-home-card-link">Start a quiz <ArrowRight size={14} /></span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="mobile-home-empty-card"><strong>Choose a skill to practice</strong><p>Browse assessments across education, careers, and professional skills.</p><Link to="/assessment">Open assessments <ArrowRight size={14} /></Link></div>
        )}
      </section>

      <section className="mobile-home-section">
        <div className="mobile-home-section-heading">
          <div><span className="mobile-home-kicker">YOUR ROADMAP</span><h2>Continue learning</h2></div>
          <Link to="/learning">Open roadmap <ArrowRight size={15} /></Link>
        </div>
        {nextLearningItems.length ? (
          <div className="mobile-home-card-strip">
            {nextLearningItems.map((item) => (
              <article className="mobile-home-learning-card" key={item.skill}>
                <span className="mobile-home-card-icon"><BookOpenCheck size={19} /></span>
                <small>{item.level} pathway</small>
                <h3>{item.skill}</h3>
                <p>{item.topics?.[0] || `Continue your ${item.skill} learning path.`}</p>
                {item.resourceUrl ? <a href={item.resourceUrl} target="_blank" rel="noreferrer">Open learning resource <ArrowRight size={14} /></a> : <Link to="/learning">View roadmap <ArrowRight size={14} /></Link>}
              </article>
            ))}
          </div>
        ) : (
          <div className="mobile-home-empty-card"><strong>No unfinished roadmap items</strong><p>Your personalized learning roadmap will appear here when you have goals to build toward.</p><Link to="/learning">View learning roadmap <ArrowRight size={14} /></Link></div>
        )}
      </section>

      <section className="mobile-home-section mobile-home-quick-links">
        <div className="mobile-home-section-heading">
          <div><span className="mobile-home-kicker">DISCOVER</span><h2>Skills to build</h2></div>
          <Link to="/skills">My skills <ArrowRight size={15} /></Link>
        </div>
        {recommendedCareers.some((career) => career.missingSkills?.length) ? (
          <div className="mobile-home-skill-list">
            {[...new Set(recommendedCareers.flatMap((career) => career.missingSkills || []))].slice(0, 8).map((skill) => (
              <Link to="/learning" key={skill}><span>{skill}</span><ChevronRight size={16} /></Link>
            ))}
          </div>
        ) : <div className="mobile-home-empty-card"><strong>Add a career goal to find next skills</strong><p>Suggested skills are based on gaps between your profile and selected career paths.</p><Link to="/onboarding">Set a career goal <ArrowRight size={14} /></Link></div>}
      </section>

      <section className="mobile-home-section">
        <div className="mobile-home-section-heading">
          <div><span className="mobile-home-kicker">YOUR ACTIVITY</span><h2>Recently viewed</h2></div>
          <Link to="/dashboard">Progress <ArrowRight size={15} /></Link>
        </div>
        {recentPages.length ? (
          <div className="mobile-home-recent-list">
            {recentPages.map((page) => <Link to={page.path} key={page.path}><Clock3 size={17} /><span>{page.label}</span><ChevronRight size={16} /></Link>)}
          </div>
        ) : <div className="mobile-home-empty-card"><strong>Your visited pages will show up here</strong><p>Open a learning, career, or assessment page and return to see it in this list.</p></div>}
      </section>

      <footer className="mobile-home-footer">
        <span>SkillSync AI</span>
        <span>{unfinishedTasks.length ? `${unfinishedTasks.length} study task${unfinishedTasks.length === 1 ? '' : 's'} left for today` : 'Your learning progress is based on your saved activity.'}</span>
      </footer>
    </main>
  );
};

export default MobileHomePage;
