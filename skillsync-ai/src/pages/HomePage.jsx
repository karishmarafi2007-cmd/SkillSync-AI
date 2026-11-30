import { ArrowRight, BrainCircuit, CheckCircle2, GraduationCap, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

const features = [
  { title: 'Universal Skill Profile', description: 'Organize technical, creative, communication, professional, leadership, and domain-specific skills.' },
  { title: 'Career-Aligned Assessments', description: 'Practice knowledge and reasoning topics selected for your interests and career domains.' },
  { title: 'Personalized Growth Plan', description: 'Explore role matches, skill gaps, and learning steps shaped by your goals and experience.' },
];

const steps = [
  'Share your education, interests, experience, and career goals.',
  'Build a categorized skill profile and take relevant assessments.',
  'Explore career matches and track progress on your learning roadmap.',
];

const HomePage = () => (
  <div className="page-shell home-shell">
    <header className="topbar">
      <div className="brand-wrap">
        <div className="brand-mark">S</div>
        <span>SkillSync AI</span>
      </div>
      <nav className="nav-links">
        <a href="#about">About</a>
        <a href="#features">Features</a>
        <a href="#how-it-works">How it works</a>
        <Link to="/login">Login</Link>
        <Link to="/register" className="nav-button">Register</Link>
      </nav>
    </header>

    <main>
      <section className="hero-section">
        <div className="hero-copy">
          <span className="eyebrow">Career guidance for every background</span>
          <h1>Discover Your Skills. Build Your Future.</h1>
          <p>
            From school students and graduates to working professionals and career changers,
            SkillSync AI helps you map your skills, explore career options, and plan what to learn next.
          </p>
          <div className="hero-actions">
            <Link to="/register" className="primary-btn">
              Get Started <ArrowRight size={18} />
            </Link>
            <Link to="/login" className="secondary-btn">Login</Link>
          </div>
        </div>

        <div className="hero-panel">
          <div className="panel-card glass-box">
            <div className="panel-header">
              <Sparkles size={16} />
              <span>YOUR CAREER JOURNEY</span>
            </div>
            <h3>More than a degree</h3>
            <p>Your profile brings together the things that shape your next step:</p>
            <ul>
              <li><CheckCircle2 size={16} /> Interests, education, and career stage</li>
              <li><CheckCircle2 size={16} /> Skills you have and skills you want to build</li>
              <li><CheckCircle2 size={16} /> Assessments and learning progress</li>
            </ul>
          </div>
        </div>
      </section>

      <section id="features" className="section-block">
        <div className="section-heading">
          <span className="eyebrow">Features</span>
          <h2>Tools for your next step</h2>
        </div>
        <div className="feature-grid">
          {features.map((feature) => (
            <div key={feature.title} className="info-card">
              <BrainCircuit size={32} color="#5b4ef5" />
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="section-block alternative">
        <div className="section-heading">
          <span className="eyebrow">How it works</span>
          <h2>From self-discovery to steady progress</h2>
        </div>
        <div className="steps-grid">
          {steps.map((step, index) => (
            <div key={step} className="step-card">
              <div className="step-number">0{index + 1}</div>
              <p>{step}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="about" className="section-block about-block">
        <div className="about-copy">
          <span className="eyebrow">About</span>
          <h2>Designed for learners at every stage.</h2>
          <p>
            Explore paths across technology, commerce, arts, science, healthcare, business, engineering,
            education, hospitality, media, design, agriculture, and skilled trades. Recommendations use
            your interests and skills—not just your degree.
          </p>
        </div>
        <div className="about-highlight">
          <GraduationCap size={44} color="#5b4ef5" />
          <h3>Personalized learning roadmap</h3>
          <p>Focus on the right skills to improve your career readiness and target the roles that match your strengths.</p>
        </div>
      </section>
    </main>

    <footer className="site-footer">
      <p>© 2026 SkillSync AI. Built for smarter career planning.</p>
    </footer>
  </div>
);

export default HomePage;
