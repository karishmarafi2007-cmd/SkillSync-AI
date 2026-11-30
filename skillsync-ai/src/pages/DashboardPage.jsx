import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity, ArrowRight, ArrowUpRight, Award, BookOpenCheck, BriefcaseBusiness,
  Check, CircleHelp, Code2, Flame, GraduationCap, Layers3, MessageCircle, PenTool, RefreshCw,
  Rocket, Server, Sparkles, Target, TrendingUp, Upload, X,
} from 'lucide-react';
import {
  ArcElement, BarController, BarElement, CategoryScale, Chart as ChartJS, DoughnutController,
  Filler, Legend, LinearScale, LineController, LineElement, PointElement, Tooltip,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import { Link, useNavigate } from 'react-router-dom';
import api, { getProfileImageUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';

ChartJS.register(
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  DoughnutController,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
);

const EMPTY_STATS = {
  totalSkills: 0,
  skillAssessmentScore: null,
  careerReadiness: null,
  readinessParts: { skillScore: null, assessmentScore: null, resumeScore: null },
  readinessSuggestions: [],
  savedCareerPaths: 0,
  careerMatches: [],
  learningProgress: 0,
  completedLearningItems: 0,
  totalLearningItems: 0,
  learningStreak: 0,
  learningPoints: 0,
  completedAssessments: 0,
  achievements: [],
  featuredSkillLevels: [],
  weeklyLearningActivity: [],
  monthlyLearningActivity: [],
  assessmentHistory: [],
  skillDistribution: [],
  recentActivities: [],
};

const skillChartOptions = {
  indexAxis: 'y',
  responsive: true,
  maintainAspectRatio: false,
  animation: { duration: 750 },
  plugins: {
    legend: { display: true, position: 'bottom', labels: { color: '#526078', boxWidth: 9, boxHeight: 9, usePointStyle: true, font: { size: 10 } } },
    tooltip: { callbacks: { label: (context) => context.raw === null ? ` ${context.dataset.label}: Not assessed` : ` ${context.dataset.label}: ${context.parsed.x}%` } },
  },
  scales: {
    x: { min: 0, max: 100, grid: { color: 'rgba(23,36,61,.07)' }, ticks: { color: '#526078', callback: (value) => `${value}%` }, border: { display: false } },
    y: { grid: { display: false }, ticks: { color: '#53647b', font: { weight: 600 } }, border: { display: false } },
  },
};

const activityChartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  animation: { duration: 650 },
  plugins: {
    legend: { display: false },
    tooltip: { callbacks: { label: (context) => ` ${context.parsed.y} task${context.parsed.y === 1 ? '' : 's'} completed` } },
  },
  scales: {
    x: { grid: { display: false }, ticks: { color: '#526078' }, border: { display: false } },
    y: { beginAtZero: true, ticks: { precision: 0, color: '#526078' }, grid: { color: 'rgba(23,36,61,.07)' }, border: { display: false } },
  },
};

const historyChartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  animation: { duration: 650 },
  plugins: {
    legend: { display: false },
    tooltip: { callbacks: { label: (context) => ` ${context.parsed.y}% · ${context.dataset.categoryLabels[context.dataIndex]}` } },
  },
  scales: {
    x: { grid: { display: false }, ticks: { color: '#526078', maxRotation: 0 }, border: { display: false } },
    y: { min: 0, max: 100, ticks: { color: '#526078', callback: (value) => `${value}%` }, grid: { color: 'rgba(23,36,61,.07)' }, border: { display: false } },
  },
};

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
};

const formatDate = (date) => new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
}).format(date);

const formatActivityDate = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Recently';
  const days = Math.floor((Date.now() - date.getTime()) / 86400000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(date);
};

const AnimatedNumber = ({ value, suffix = '' }) => {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    let frameId;
    const startTime = performance.now();
    const duration = 700;
    const animate = (now) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - ((1 - progress) ** 3);
      setDisplayValue(Math.round(value * eased));
      if (progress < 1) frameId = requestAnimationFrame(animate);
    };
    frameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameId);
  }, [value]);

  return <>{displayValue}{suffix}</>;
};

const StatCard = ({ icon: Icon, label, value, suffix = '', detail, accent }) => (
  <article className={`dashboard-stat-card ${accent}`}>
    <div className="dashboard-stat-top">
      <span className="dashboard-stat-icon"><Icon size={19} /></span>
      <span className="dashboard-stat-decoration"><ArrowUpRight size={16} /></span>
    </div>
    <div className="dashboard-stat-value">{value === null || value === undefined ? '—' : <AnimatedNumber value={value} suffix={suffix} />}</div>
    <div className="dashboard-stat-label">{label}</div>
    <div className="dashboard-stat-detail">{detail}</div>
  </article>
);

const careerIcon = (title) => {
  if (title.includes('Designer')) return PenTool;
  if (title.includes('Backend')) return Server;
  if (title.includes('Full Stack')) return Layers3;
  return Code2;
};

const achievementIcon = (id) => ({
  assessment: GraduationCap,
  learning: BookOpenCheck,
  streak: Flame,
  skills: Sparkles,
}[id] || Award);

const DashboardCareerAssistant = () => {
  const [open, setOpen] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [checking, setChecking] = useState(true);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api.get('/features/ai/status')
      .then(({ data }) => {
        if (active) setConfigured(Boolean(data.features.careerChat));
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || 'Could not verify AI assistant availability.');
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => { active = false; };
  }, []);

  const sendMessage = async (event) => {
    event.preventDefault();
    const content = input.trim();
    if (!content || sending || !configured) return;
    const nextMessages = [...messages, { role: 'user', content }];
    setMessages(nextMessages);
    setInput('');
    setSending(true);
    setError('');
    try {
      const { data } = await api.post('/features/ai/chat', { messages: nextMessages.slice(-20) });
      setMessages([...nextMessages.slice(-19), { role: 'assistant', content: data.reply }]);
    } catch (requestError) {
      setMessages(nextMessages.slice(-20));
      setInput(content);
      setError(requestError.response?.data?.message || 'Could not send your question.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="dashboard-assistant">
      {open ? (
        <section className="dashboard-assistant-panel" aria-label="AI career assistant">
          <header className="assistant-header">
            <div className="assistant-heading">
              <span className="assistant-avatar"><Sparkles size={18} /></span>
              <div><strong>Career assistant</strong><small>{checking ? 'Checking availability…' : configured ? 'AI guidance is online' : 'Provider not configured'}</small></div>
            </div>
            <button type="button" className="assistant-close" aria-label="Close career assistant" onClick={() => setOpen(false)}><X size={18} /></button>
          </header>
          <div className="assistant-messages" aria-live="polite">
            {!messages.length ? (
              <div className="assistant-welcome">
                <span className="assistant-orbit"><Sparkles size={23} /></span>
                <strong>Your career, in focus.</strong>
                <p>Ask about building skills, preparing for interviews, or choosing a learning path.</p>
              </div>
            ) : messages.map((message, index) => (
              <div className={`assistant-message ${message.role}`} key={`${message.role}-${index}`}>
                <span>{message.role === 'user' ? 'You' : 'SkillSync AI'}</span>
                <p>{message.content}</p>
              </div>
            ))}
            {sending ? <div className="assistant-message assistant"><span>SkillSync AI</span><p>Thinking through your question…</p></div> : null}
          </div>
          {error ? <p className="assistant-error" role="alert">{error}</p> : null}
          {!checking && !configured ? (
            <div className="assistant-unavailable">
              <p>AI chat needs a Gemini API key configured on the backend. No AI response is being simulated.</p>
              <Link to="/chat" onClick={() => setOpen(false)}>View assistant status <ArrowRight size={14} /></Link>
            </div>
          ) : null}
          <form className="assistant-form" onSubmit={sendMessage}>
            <input
              aria-label="Ask the career assistant"
              maxLength={1200}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={configured ? 'Ask a career question…' : 'AI chat is unavailable'}
              disabled={!configured || checking || sending}
            />
            <button type="submit" className="assistant-send" aria-label="Send message" disabled={!configured || checking || sending || !input.trim()}>
              <ArrowUpRight size={17} />
            </button>
          </form>
          <Link className="assistant-full-link" to="/chat" onClick={() => setOpen(false)}>Open full career chat <ArrowRight size={14} /></Link>
        </section>
      ) : null}
      <button
        type="button"
        className={`assistant-launcher${open ? ' is-open' : ''}`}
        onClick={() => setOpen((previous) => !previous)}
        aria-expanded={open}
        aria-label={open ? 'Close AI career assistant' : 'Open AI career assistant'}
      >
        {open ? <X size={20} /> : <MessageCircle size={20} />}
        <span>{open ? 'Close assistant' : 'Ask career AI'}</span>
        {!open ? <i aria-hidden="true" /> : null}
      </button>
    </div>
  );
};

const DashboardPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(EMPTY_STATS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activityPeriod, setActivityPeriod] = useState('week');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/dashboard/overview');
      setStats({ ...EMPTY_STATS, ...data });
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not load your dashboard. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api.get('/dashboard/overview')
      .then(({ data }) => {
        if (active) setStats({ ...EMPTY_STATS, ...data });
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || 'Could not load your dashboard. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const skillChartData = useMemo(() => ({
    labels: stats.featuredSkillLevels.map((skill) => skill.name),
    datasets: [
      {
        label: 'Current level',
        data: stats.featuredSkillLevels.map((skill) => skill.value),
        backgroundColor: '#159d91',
        borderRadius: 6,
        borderSkipped: false,
        barThickness: 13,
      },
      {
        label: 'Target',
        data: stats.featuredSkillLevels.map((skill) => skill.targetValue),
        backgroundColor: 'rgba(120, 100, 200, .22)',
        borderRadius: 6,
        borderSkipped: false,
        barThickness: 13,
      },
    ],
  }), [stats.featuredSkillLevels]);

  const skillDistributionChartData = useMemo(() => ({
    labels: stats.skillDistribution.map((item) => item.category),
    datasets: [{
      data: stats.skillDistribution.map((item) => item.count),
      backgroundColor: ['#159d91', '#7864c8', '#5596c6', '#e3a34b', '#64b590', '#d0798b'],
      borderColor: '#fff',
      borderWidth: 3,
      hoverOffset: 5,
    }],
  }), [stats.skillDistribution]);

  const activitySeries = activityPeriod === 'week' ? stats.weeklyLearningActivity : stats.monthlyLearningActivity;
  const activityChartData = useMemo(() => ({
    labels: activitySeries.map((item) => item.label),
    datasets: [{
      data: activitySeries.map((item) => item.completed),
      backgroundColor: 'rgba(88, 199, 222, .72)',
      hoverBackgroundColor: '#74e2db',
      borderRadius: 8,
      maxBarThickness: 34,
    }],
  }), [activitySeries]);

  const historyChartData = useMemo(() => ({
    labels: stats.assessmentHistory.map((item) => new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(item.date))),
    datasets: [{
      data: stats.assessmentHistory.map((item) => item.score),
      categoryLabels: stats.assessmentHistory.map((item) => item.category),
      borderColor: '#9e8dff',
      backgroundColor: 'rgba(158, 141, 255, .15)',
      pointBackgroundColor: '#77e0d2',
      pointBorderColor: '#e8e4ff',
      pointBorderWidth: 2,
      pointRadius: 4,
      pointHoverRadius: 7,
      fill: true,
      tension: 0.38,
    }],
  }), [stats.assessmentHistory]);

  const readinessChartData = useMemo(() => ({
    datasets: [{
      data: stats.careerReadiness === null
        ? [0, 100]
        : [stats.careerReadiness, 100 - stats.careerReadiness],
      backgroundColor: ['#69ded2', 'rgba(255,255,255,.09)'],
      borderWidth: 0,
      hoverOffset: 4,
      circumference: 360,
      rotation: 270,
    }],
  }), [stats.careerReadiness]);

  const displayName = user?.name?.trim() || 'Student';
  const quickActions = [
    { label: 'Analyze resume', icon: Upload, path: '/resume', style: 'dashboard-action-primary' },
    { label: 'Take assessment', icon: Target, path: '/assessment', style: 'dashboard-action-light' },
    { label: 'Explore careers', icon: BriefcaseBusiness, path: '/careers', style: 'dashboard-action-outline' },
  ];

  if (loading) {
    return (
      <div className="page-shell dashboard-shell">
        <div className="dashboard-loading" role="status"><span className="dashboard-spinner" /><div><strong>Preparing your career snapshot</strong><p>Gathering your profile, progress, and recommendations…</p></div></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-shell dashboard-shell">
        <div className="dashboard-error panel-card" role="alert">
          <CircleHelp size={30} />
          <div><h2>We couldn’t load your dashboard</h2><p>{error}</p><button type="button" className="dashboard-button dashboard-action-primary" onClick={loadDashboard}><RefreshCw size={16} /> Try again</button></div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-shell dashboard-shell">
      <header className="dashboard-topbar">
        <div className="dashboard-breadcrumb"><span>Workspace</span><span className="breadcrumb-divider">/</span><strong>Overview</strong></div>
        <div className="dashboard-date"><span className="date-pulse" />{formatDate(new Date())}</div>
        <button type="button" className="dashboard-account" onClick={() => navigate('/profile')} aria-label="Open your profile">
          {user?.profileImage ? <img src={getProfileImageUrl(user.profileImage)} alt="" /> : <span className="account-initial">{displayName.charAt(0).toUpperCase()}</span>}
          <span><strong>{displayName}</strong><small>Student account</small></span>
          <ArrowUpRight size={15} />
        </button>
      </header>

      <section className="dashboard-welcome">
        <div className="welcome-orb welcome-orb-one" />
        <div className="welcome-orb welcome-orb-two" />
        <div className="welcome-copy">
          <span className="welcome-kicker"><Sparkles size={15} /> YOUR CAREER, IN SYNC</span>
          <h1>{getGreeting()}, {displayName.split(' ')[0]}<span className="welcome-wave">.</span></h1>
          <p>Small steps today can shape the career you want tomorrow. Here’s your progress at a glance.</p>
          <div className="welcome-actions">
            {quickActions.map(({ label, icon: Icon, path, style }) => (
              <Link className={`dashboard-button ${style}`} key={path} to={path}><Icon size={16} />{label}</Link>
            ))}
          </div>
        </div>
        <div className="welcome-quote">
          <span className="quote-mark">“</span>
          <p>Great careers are built one curious day at a time.</p>
          <span className="quote-caption">A little progress adds up.</span>
          <div className="quote-sparkle"><Rocket size={21} /></div>
        </div>
      </section>

      <section className="dashboard-stat-grid" aria-label="Career statistics">
        <StatCard icon={Sparkles} label="Total skills" value={stats.totalSkills} detail="In your profile" accent="stat-violet" />
        <StatCard icon={Target} label="Assessment score" value={stats.skillAssessmentScore} suffix="%" detail={stats.completedAssessments ? `${stats.completedAssessments} completed assessment${stats.completedAssessments === 1 ? '' : 's'}` : 'No assessments yet'} accent="stat-cyan" />
        <StatCard icon={Activity} label="Career readiness" value={stats.careerReadiness} suffix="%" detail="From your saved profile data" accent="stat-teal" />
        <StatCard icon={BriefcaseBusiness} label="Career paths" value={stats.savedCareerPaths} detail="Saved to your profile" accent="stat-pink" />
      </section>

      <section className="dashboard-feature-grid">
        <article className="dashboard-panel readiness-panel">
          <div className="dashboard-section-heading">
            <div><span className="dashboard-overline">PROFILE-BASED SNAPSHOT</span><h2>Career readiness</h2></div>
            <span className="dashboard-heading-icon"><Sparkles size={17} /></span>
          </div>
          <p className="dashboard-panel-intro">A transparent estimate weighted across your saved skills (40%), latest assessment (30%), and resume score (30%). Missing sources are excluded.</p>
          <div className="readiness-overview">
            <div className="readiness-chart">
              <Doughnut data={readinessChartData} options={{ responsive: true, maintainAspectRatio: false, cutout: '82%', plugins: { legend: { display: false }, tooltip: { enabled: false } } }} />
              <div className="readiness-chart-center"><strong>{stats.careerReadiness === null ? '—' : <AnimatedNumber value={stats.careerReadiness} suffix="%" />}</strong><span>{stats.careerReadiness === null ? 'not rated' : 'ready'}</span></div>
            </div>
            <div className="readiness-parts">
              {[
                { label: 'Skill score', value: stats.readinessParts.skillScore, color: 'readiness-skill' },
                { label: 'Resume score', value: stats.readinessParts.resumeScore, color: 'readiness-resume' },
                { label: 'Assessment', value: stats.readinessParts.assessmentScore, color: 'readiness-assessment' },
              ].map((part) => (
                <div className="readiness-part" key={part.label}>
                  <span className={`readiness-dot ${part.color}`} />
                  <span>{part.label}</span>
                  <strong>{part.value === null || part.value === undefined ? '—' : `${part.value}%`}</strong>
                </div>
              ))}
            </div>
          </div>
          <div className="readiness-suggestions">
            <h3><Target size={15} /> Focus areas</h3>
            {stats.readinessSuggestions.map((suggestion) => <p key={suggestion}><ArrowRight size={14} />{suggestion}</p>)}
          </div>
        </article>

        <article className="dashboard-panel skills-panel">
          <div className="dashboard-section-heading">
            <div><span className="dashboard-overline">PROFILE SNAPSHOT</span><h2>Skill analytics</h2></div>
            <Link to="/profile" className="dashboard-icon-link" aria-label="Manage your skills"><ArrowUpRight size={17} /></Link>
          </div>
          <p className="dashboard-panel-intro">Current proficiency comes from saved skill records. Targets reflect the requirements of your saved career and learning goals.</p>
          {stats.featuredSkillLevels.length ? (
            <div className="skill-analytics-grid">
              <div className="dashboard-chart skill-chart"><Bar data={skillChartData} options={skillChartOptions} /></div>
              <div className="skill-distribution-panel">
                <h3>Skill distribution</h3>
                {stats.skillDistribution.length ? (
                  <div className="dashboard-chart skill-distribution-chart"><Doughnut data={skillDistributionChartData} options={{ responsive: true, maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'bottom', labels: { color: '#526078', boxWidth: 9, boxHeight: 9, usePointStyle: true, font: { size: 10 } } } } }} /></div>
                ) : <p className="history-empty">Add skills to see their category distribution.</p>}
              </div>
            </div>
          ) : (
            <div className="dashboard-empty-chart"><Sparkles size={22} /><strong>Your skill map starts here</strong><span>Add skills and career goals to compare your level with career targets.</span><Link to="/onboarding">Discover career goals <ArrowRight size={14} /></Link></div>
          )}
          <div className="skill-status-row">
            {stats.featuredSkillLevels.map((skill) => (
              <span className={skill.proficiency ? 'skill-status-item is-added' : 'skill-status-item'} key={skill.name}>
                <i />{skill.name}<small>{skill.proficiency || 'Goal'}</small>
              </span>
            ))}
          </div>
          <div className="skill-history">
            <div className="history-heading"><span>Assessment progress</span><span>Recorded scores</span></div>
            {stats.assessmentHistory.length ? (
              <div className="dashboard-chart history-chart"><Line data={historyChartData} options={historyChartOptions} /></div>
            ) : <p className="history-empty">Your completed assessment scores will appear here over time.</p>}
          </div>
        </article>
      </section>

      <section className="dashboard-middle-grid">
        <article className="dashboard-panel learning-panel">
          <div className="dashboard-section-heading">
            <div><span className="dashboard-overline">CONSISTENCY BUILDS MOMENTUM</span><h2>Learning activity</h2></div>
            <div className="activity-period" role="group" aria-label="Learning activity period">
              <button type="button" className={activityPeriod === 'week' ? 'selected' : ''} onClick={() => setActivityPeriod('week')} aria-pressed={activityPeriod === 'week'}>Week</button>
              <button type="button" className={activityPeriod === 'month' ? 'selected' : ''} onClick={() => setActivityPeriod('month')} aria-pressed={activityPeriod === 'month'}>Month</button>
            </div>
          </div>
          <div className="learning-chart-meta"><strong>{stats.completedLearningItems}</strong><span>tasks completed</span><span className="learning-progress-meta"><TrendingUp size={14} /> {stats.learningProgress}% roadmap progress</span></div>
          {stats.totalLearningItems ? (
            <div className="dashboard-chart activity-chart"><Bar data={activityChartData} options={activityChartOptions} /></div>
          ) : (
            <div className="dashboard-empty-chart compact"><BookOpenCheck size={22} /><strong>No learning roadmap yet</strong><span>Choose a career path to build a personalized roadmap.</span><Link to="/learning">Explore learning <ArrowRight size={14} /></Link></div>
          )}
          <Link className="dashboard-text-link" to="/learning">Continue learning <ArrowRight size={15} /></Link>
        </article>

        <article className="dashboard-panel achievement-panel">
          <div className="dashboard-section-heading">
            <div><span className="dashboard-overline">MILESTONES</span><h2>Your achievements</h2></div>
            <span className="dashboard-heading-icon"><Award size={17} /></span>
          </div>
          <div className="achievement-summary">
            <div><span className="achievement-summary-icon"><Flame size={18} /></span><strong>{stats.learningStreak}</strong><small>day learning streak</small></div>
            <div><span className="achievement-summary-icon points"><Sparkles size={18} /></span><strong>{stats.learningPoints}</strong><small>10 per task · 25 per assessment</small></div>
          </div>
          <div className="achievement-list">
            {stats.achievements.map((achievement) => {
              const Icon = achievementIcon(achievement.id);
              return (
                <div className={`achievement-item${achievement.unlocked ? ' unlocked' : ''}`} key={achievement.id}>
                  <span className="achievement-badge"><Icon size={16} /></span>
                  <span className="achievement-copy"><strong>{achievement.title}</strong><small>{achievement.description}</small></span>
                  {achievement.unlocked ? <Check size={16} className="achievement-check" /> : <span className="achievement-locked">Locked</span>}
                </div>
              );
            })}
          </div>
        </article>
      </section>

      <section className="dashboard-panel careers-panel">
        <div className="dashboard-section-heading">
          <div><span className="dashboard-overline">MATCHED TO YOUR SAVED SKILLS</span><h2>Explore career paths</h2></div>
          <Link to="/careers" className="dashboard-text-link">All career matches <ArrowRight size={15} /></Link>
        </div>
        <p className="dashboard-panel-intro">Match percentages compare your recorded skills with each role’s required skills. They are profile matches, not job offers.</p>
        <div className="dashboard-career-grid">
          {stats.careerMatches.map((career) => {
            const Icon = careerIcon(career.title);
            const displayTitle = career.title === 'UX/UI Designer' ? 'UI/UX Designer' : career.title;
            const careerPath = career.title === 'UX/UI Designer' ? '/jobs' : '/careers';
            const matchingPreview = career.matchingSkills.slice(0, 3);
            const missingPreview = career.missingSkills.slice(0, 3);
            return (
              <article className="career-match-card" key={career.title}>
                <div className="career-card-top">
                  <span className="career-card-icon"><Icon size={19} /></span>
                  <span className="career-match-score">{career.matchScore}%<small>match</small></span>
                </div>
                <h3>{displayTitle}</h3>
                <div className="career-match-track" aria-label={`${career.matchScore}% skill match`}><span style={{ width: `${career.matchScore}%` }} /></div>
                <div className="career-skill-group">
                  <span>Skills on profile · {career.matchingSkills.length}/{career.requiredSkills.length}</span>
                  <div className="career-skill-chips">{matchingPreview.length ? matchingPreview.map((skill) => <span className="match-chip" key={skill}>{skill}</span>) : <small>No mapped skills yet</small>}{career.matchingSkills.length > matchingPreview.length ? <span className="match-chip">+{career.matchingSkills.length - matchingPreview.length}</span> : null}</div>
                </div>
                <div className="career-skill-group missing">
                  <span>Skills to develop · {career.missingSkills.length}</span>
                  <div className="career-skill-chips">{missingPreview.length ? missingPreview.map((skill) => <span className="missing-chip" key={skill}>{skill}</span>) : <small>All listed skills are on your profile</small>}{career.missingSkills.length > missingPreview.length ? <span className="missing-chip">+{career.missingSkills.length - missingPreview.length}</span> : null}</div>
                </div>
                <Link className="career-details-link" to={careerPath}>View details <ArrowUpRight size={15} /></Link>
              </article>
            );
          })}
        </div>
      </section>

      <section className="dashboard-panel recent-panel">
        <div className="dashboard-section-heading">
          <div><span className="dashboard-overline">YOUR JOURNEY SO FAR</span><h2>Recent activity</h2></div>
          <span className="dashboard-heading-icon"><Activity size={17} /></span>
        </div>
        {stats.recentActivities.length ? (
          <div className="recent-activity-list">
            {stats.recentActivities.map((activity) => (
              <article className="recent-activity-item" key={activity.id || `${activity.title}-${activity.date}`}>
                <span className={`activity-type-icon activity-${activity.type || 'default'}`}>
                  {activity.type === 'assessment' ? <Target size={16} /> : activity.type === 'resume' ? <Upload size={16} /> : activity.type === 'learning' ? <BookOpenCheck size={16} /> : <Sparkles size={16} />}
                </span>
                <div><strong>{activity.title}</strong><p>{activity.description}</p></div>
                <time dateTime={activity.date}>{formatActivityDate(activity.date)}</time>
              </article>
            ))}
          </div>
        ) : (
          <div className="dashboard-activity-empty"><span><Activity size={20} /></span><div><strong>Your journey begins here</strong><p>Complete an assessment, add a skill, analyze your resume, or start a learning task. Your real activity will appear here.</p></div><Link to="/assessment" className="dashboard-text-link">Get started <ArrowRight size={15} /></Link></div>
        )}
      </section>

      <footer className="dashboard-footer"><span>SkillSync AI</span><span>Your next opportunity starts with your next step.</span><Link to="/profile">Manage profile <ArrowUpRight size={14} /></Link></footer>
      <DashboardCareerAssistant />
    </div>
  );
};

export default DashboardPage;
