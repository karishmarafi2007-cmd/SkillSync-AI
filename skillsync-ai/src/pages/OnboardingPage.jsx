import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, Clock3, Compass, GraduationCap, Plus, Sparkles } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const careerDomains = [
  'Technology and IT',
  'Commerce and Finance',
  'Arts and Humanities',
  'Science and Research',
  'Healthcare',
  'Business and Management',
  'Engineering and Architecture',
  'Education and Teaching',
  'Hospitality and Tourism',
  'Media and Communication',
  'Design and Creative Arts',
  'Agriculture and Environment',
  'Skilled Trades',
];

const careerStages = [
  'School student',
  'College or university student',
  'Graduate',
  'Working professional',
  'Job seeker',
  'Career changer',
  'Self-learner',
  'Other',
];
const experienceOptions = ['Beginner', 'Intermediate', 'Advanced'];
const learningTimeOptions = ['30 minutes', '1 hour', '2 hours', '3+ hours'];
const preferenceOptions = ['Videos', 'Reading', 'Practical coding', 'Practical exercises', 'Interactive quizzes', 'Audio lessons', 'Group learning', 'Guided projects'];
const skillCategories = ['Technical', 'Creative', 'Communication', 'Professional', 'Leadership', 'Domain-specific'];
const interestOptions = [
  'Web Development', 'Accounting and Finance', 'Writing and Literature', 'Scientific Research',
  'Healthcare and Wellbeing', 'Business Strategy', 'Engineering', 'Teaching and Learning',
  'Hospitality', 'Journalism', 'Visual Arts', 'Agriculture', 'Skilled Trades',
  'Public Service', 'Psychology', 'Entrepreneurship', 'Environmental Sustainability',
  'Communication', 'Data and Analytics', 'Design',
];
const careerGoalOptions = [
  'Explore career options',
  'Prepare for a first job',
  'Advance in my current career',
  'Change career direction',
  'Build confidence and skills',
  'Prepare for further education',
  'Start or grow a business',
];
const careerOptions = [
  'Frontend Developer', 'Backend Developer', 'Full Stack Developer', 'AI Engineer', 'Data Analyst',
  'UI/UX Designer', 'Cybersecurity Analyst', 'Accountant', 'Financial Analyst', 'Bookkeeper',
  'Writer and Editor', 'Historian', 'Research Assistant', 'Laboratory Technician', 'Environmental Scientist',
  'Registered Nurse', 'Healthcare Administrator', 'Public Health Specialist', 'Project Coordinator',
  'Human Resources Specialist', 'Operations Analyst', 'Civil Engineer', 'Mechanical Engineer', 'Architect',
  'Teacher', 'Instructional Designer', 'Hotel Manager', 'Tourism Coordinator', 'Journalist',
  'Public Relations Specialist', 'Graphic Designer', 'Agronomist', 'Electrician', 'Chef',
];
const skillOptions = [
  { name: 'HTML', category: 'Technical' }, { name: 'CSS', category: 'Technical' }, { name: 'JavaScript', category: 'Technical' },
  { name: 'Python', category: 'Technical' }, { name: 'SQL', category: 'Technical' }, { name: 'Excel', category: 'Technical' },
  { name: 'Data Analysis', category: 'Technical' }, { name: 'Accounting', category: 'Domain-specific' },
  { name: 'Bookkeeping', category: 'Domain-specific' }, { name: 'Financial Planning', category: 'Domain-specific' },
  { name: 'Research', category: 'Professional' }, { name: 'Writing', category: 'Creative' },
  { name: 'Editing', category: 'Creative' }, { name: 'Graphic Design', category: 'Creative' },
  { name: 'Photography', category: 'Creative' }, { name: 'Figma', category: 'Technical' },
  { name: 'Communication', category: 'Communication' }, { name: 'Public Speaking', category: 'Communication' },
  { name: 'Teamwork', category: 'Professional' }, { name: 'Problem Solving', category: 'Professional' },
  { name: 'Project Management', category: 'Professional' }, { name: 'Leadership', category: 'Leadership' },
  { name: 'Teaching', category: 'Domain-specific' }, { name: 'Lesson Planning', category: 'Domain-specific' },
  { name: 'Patient Care', category: 'Domain-specific' }, { name: 'First Aid', category: 'Domain-specific' },
  { name: 'Laboratory Techniques', category: 'Domain-specific' }, { name: 'CAD', category: 'Technical' },
  { name: 'Mechanical Design', category: 'Domain-specific' }, { name: 'Food Preparation', category: 'Domain-specific' },
  { name: 'Customer Service', category: 'Communication' }, { name: 'Sales', category: 'Professional' },
  { name: 'Marketing', category: 'Professional' }, { name: 'Time Management', category: 'Professional' },
  { name: 'Negotiation', category: 'Communication' }, { name: 'Conflict Resolution', category: 'Leadership' },
  { name: 'Crop Management', category: 'Domain-specific' }, { name: 'Environmental Monitoring', category: 'Domain-specific' },
  { name: 'Electrical Safety', category: 'Domain-specific' }, { name: 'Networking', category: 'Technical' },
];

const emptyPreferences = {
  educationBackground: '',
  currentCourse: '',
  careerStage: '',
  careerDomains: [],
  interests: [],
  careerGoals: [],
  experienceLevel: '',
  skills: [],
  skillCategories: {},
  skillProficiencies: {},
  desiredSkills: [],
  preferredCareer: '',
  dailyLearningTime: '',
  learningPreferences: [],
};

const normalize = (value) => value.trim().toLocaleLowerCase();
const supportedCategories = new Set(skillCategories);

const OnboardingPage = () => {
  const navigate = useNavigate();
  const { syncUser } = useAuth();
  const [form, setForm] = useState(emptyPreferences);
  const [step, setStep] = useState(0);
  const [customInterest, setCustomInterest] = useState('');
  const [customSkill, setCustomSkill] = useState('');
  const [customSkillCategory, setCustomSkillCategory] = useState('Domain-specific');
  const [customGoal, setCustomGoal] = useState('');
  const [customDesiredSkill, setCustomDesiredSkill] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([api.get('/users/profile'), api.get('/skills')])
      .then(([{ data: profile }, { data: savedSkills }]) => {
        if (!active) return;
        const skills = savedSkills || [];
        setForm({
          ...emptyPreferences,
          educationBackground: profile.educationBackground || profile.education || '',
          currentCourse: profile.currentCourse || profile.education || '',
          careerStage: profile.careerStage || '',
          careerDomains: profile.careerDomains || [],
          interests: profile.interests || [],
          careerGoals: profile.careerGoals?.length ? profile.careerGoals : (profile.preferredCareer ? [profile.preferredCareer] : []),
          experienceLevel: profile.experienceLevel || '',
          skills: skills.map((skill) => skill.name),
          skillCategories: Object.fromEntries(skills.map((skill) => [
            skill.name,
            supportedCategories.has(skill.category) ? skill.category : 'Domain-specific',
          ])),
          skillProficiencies: Object.fromEntries(skills.map((skill) => [skill.name, skill.proficiency || 'Unassessed'])),
          desiredSkills: profile.desiredSkills || [],
          preferredCareer: profile.preferredCareer || '',
          dailyLearningTime: profile.dailyLearningTime || '',
          learningPreferences: profile.learningPreferences || [],
        });
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || 'Could not load your saved career preferences.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const currentSkillOptions = useMemo(() => {
    const savedNames = new Set(form.skills.map(normalize));
    return skillOptions.filter((skill) => !savedNames.has(normalize(skill.name)));
  }, [form.skills]);

  const toggleSelection = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: previous[field].includes(value)
        ? previous[field].filter((item) => item !== value)
        : [...previous[field], value],
    }));
  };

  const addCustomEntry = (field, value, setValue, skillCategory) => {
    const entry = value.trim().replace(/\s+/g, ' ');
    const maxLength = field === 'skills' || field === 'desiredSkills' ? 50 : 100;
    if (entry.length < 2 || entry.length > maxLength) {
      setError(`Custom entries must be between 2 and ${maxLength} characters.`);
      return;
    }
    if (form[field].some((item) => normalize(item) === normalize(entry))) {
      setError(`${entry} is already in your ${field === 'skills' ? 'current skills' : field === 'desiredSkills' ? 'learning goals' : field}.`);
      return;
    }
    setError('');
    setForm((previous) => ({
      ...previous,
      [field]: [...previous[field], entry],
      ...(field === 'skills' ? {
        skillCategories: { ...previous.skillCategories, [entry]: skillCategory },
        skillProficiencies: { ...previous.skillProficiencies, [entry]: 'Unassessed' },
      } : {}),
    }));
    setValue('');
  };

  const toggleCurrentSkill = (skill) => {
    setForm((previous) => {
      const selected = previous.skills.some((item) => normalize(item) === normalize(skill.name));
      const nextSkills = selected
        ? previous.skills.filter((item) => normalize(item) !== normalize(skill.name))
        : [...previous.skills, skill.name];
      const nextCategories = { ...previous.skillCategories };
      const nextProficiencies = { ...previous.skillProficiencies };
      if (selected) {
        delete nextCategories[skill.name];
        delete nextProficiencies[skill.name];
      } else {
        nextCategories[skill.name] = skill.category;
        nextProficiencies[skill.name] = 'Unassessed';
      }
      return { ...previous, skills: nextSkills, skillCategories: nextCategories, skillProficiencies: nextProficiencies };
    });
  };

  const validateStep = () => {
    if (step === 0 && (!form.educationBackground.trim() || !form.careerStage)) {
      return 'Add your education background and current career stage to continue.';
    }
    if (step === 1 && (!form.careerDomains.length || !form.interests.length || form.preferredCareer.trim().length < 2 || !form.careerGoals.length)) {
      return 'Select at least one domain, one interest, a preferred career, and one career goal.';
    }
    if (step === 3 && (!form.experienceLevel || !form.dailyLearningTime || !form.learningPreferences.length)) {
      return 'Choose your experience level, available learning time, and at least one learning style.';
    }
    return '';
  };

  const advanceStep = () => {
    const validationMessage = validateStep();
    if (validationMessage) {
      setError(validationMessage);
      return;
    }
    setError('');
    setStep((previous) => Math.min(previous + 1, 3));
  };

  const savePreferences = async (event) => {
    event.preventDefault();
    const validationMessage = validateStep();
    if (validationMessage) {
      setError(validationMessage);
      return;
    }
    setError('');
    setSaving(true);
    try {
      const { data } = await api.put('/users/onboarding', form);
      syncUser(data.user);
      navigate('/dashboard', { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not save your career profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="goal-loading" role="status"><span className="dashboard-spinner" />Loading your career profile…</div>;
  }

  const stepTitles = ['Your background', 'Career discovery', 'Your skills', 'Learning preferences'];

  return (
    <div className="goal-page">
      <header className="goal-intro">
        <span className="goal-eyebrow"><Compass size={15} /> PERSONALIZED CAREER DISCOVERY</span>
        <h1>Discover Your Career Goals</h1>
        <p>For learners from every background and career stage. Your saved profile shapes career matches, assessments, and learning plans.</p>
        <div className="goal-assurance"><Sparkles size={15} /> Your choices are saved to your private profile.</div>
      </header>

      <div className="universal-step-progress" aria-label={`Step ${step + 1} of ${stepTitles.length}`}>
        <div><span>STEP {String(step + 1).padStart(2, '0')} OF {String(stepTitles.length).padStart(2, '0')}</span><strong>{stepTitles[step]}</strong></div>
        <div className="universal-progress-track"><span style={{ width: `${((step + 1) / stepTitles.length) * 100}%` }} /></div>
      </div>

      {error ? <p className="goal-error" role="alert">{error}</p> : null}

      <form className="goal-form" onSubmit={savePreferences}>
        {step === 0 ? (
          <section className="goal-card">
            <div className="goal-step-heading"><span>01</span><div><h2>Your education and current stage</h2><p>Share your background in your own words. You can enter a school level, qualification, course, profession, or self-learning path.</p></div></div>
            <div className="universal-form-grid">
              <label className="goal-select-label">Education background
                <input maxLength={120} required value={form.educationBackground} onChange={(event) => setForm((previous) => ({ ...previous, educationBackground: event.target.value }))} placeholder="e.g. Commerce, high school, nursing, self-taught" />
              </label>
              <label className="goal-select-label">Current course or qualification
                <input maxLength={160} value={form.currentCourse} onChange={(event) => setForm((previous) => ({ ...previous, currentCourse: event.target.value }))} placeholder="e.g. Grade 12, B.Com, diploma, MBA, none" />
              </label>
              <label className="goal-select-label universal-wide">Current career stage
                <select required value={form.careerStage} onChange={(event) => setForm((previous) => ({ ...previous, careerStage: event.target.value }))}>
                  <option value="">Choose your current stage</option>
                  {careerStages.map((stageName) => <option key={stageName} value={stageName}>{stageName}</option>)}
                </select>
              </label>
            </div>
          </section>
        ) : null}

        {step === 1 ? (
          <>
            <section className="goal-card">
              <div className="goal-step-heading"><span>02</span><div><h2>Which career domains interest you?</h2><p>Choose one or more areas. These include technical and non-technical paths.</p></div></div>
              <div className="goal-choice-grid">
                {careerDomains.map((domain) => {
                  const selected = form.careerDomains.includes(domain);
                  return <button type="button" className={`goal-choice${selected ? ' selected' : ''}`} key={domain} onClick={() => toggleSelection('careerDomains', domain)} aria-pressed={selected}><span>{domain}</span><i>{selected ? <Check size={14} /> : null}</i></button>;
                })}
              </div>
            </section>
            <section className="goal-card">
              <div className="goal-step-heading"><span>03</span><div><h2>What topics and activities interest you?</h2><p>Select any that sound engaging, or add your own.</p></div></div>
              <div className="goal-skill-options">
                {interestOptions.map((interest) => <button type="button" className={`goal-tag${form.interests.includes(interest) ? ' selected' : ''}`} key={interest} onClick={() => toggleSelection('interests', interest)} aria-pressed={form.interests.includes(interest)}>{form.interests.includes(interest) ? <Check size={13} /> : <Plus size={13} />}{interest}</button>)}
                {form.interests.filter((interest) => !interestOptions.includes(interest)).map((interest) => <button type="button" className="goal-tag selected" key={interest} onClick={() => toggleSelection('interests', interest)}><Check size={13} />{interest}<span>×</span></button>)}
              </div>
              <div className="goal-custom-entry">
                <input maxLength={80} value={customInterest} onChange={(event) => setCustomInterest(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addCustomEntry('interests', customInterest, setCustomInterest); } }} placeholder="Add another interest…" aria-label="Custom interest" />
                <button type="button" className="goal-add-button" onClick={() => addCustomEntry('interests', customInterest, setCustomInterest)}><Plus size={15} /> Add interest</button>
              </div>
            </section>
            <section className="goal-card">
              <div className="goal-step-heading"><span>04</span><div><h2>What career are you working toward?</h2><p>Pick a suggestion or enter any role. Recommendations also consider your interests and skills—not just your education.</p></div></div>
              <label className="goal-select-label" htmlFor="preferred-career">Preferred career</label>
              <input id="preferred-career" list="universal-career-options" maxLength={100} required value={form.preferredCareer} onChange={(event) => setForm((previous) => ({ ...previous, preferredCareer: event.target.value }))} placeholder="Choose or enter a career" />
              <datalist id="universal-career-options">{careerOptions.map((career) => <option key={career} value={career} />)}</datalist>
              <div className="goal-step-heading universal-goal-heading"><span>05</span><div><h2>What would you like to achieve?</h2><p>Select one or more goals.</p></div></div>
              <div className="goal-skill-options">
                {careerGoalOptions.map((goal) => <button type="button" className={`goal-tag${form.careerGoals.includes(goal) ? ' selected' : ''}`} key={goal} onClick={() => toggleSelection('careerGoals', goal)} aria-pressed={form.careerGoals.includes(goal)}>{form.careerGoals.includes(goal) ? <Check size={13} /> : <Plus size={13} />}{goal}</button>)}
                {form.careerGoals.filter((goal) => !careerGoalOptions.includes(goal)).map((goal) => <button type="button" className="goal-tag selected" key={goal} onClick={() => toggleSelection('careerGoals', goal)}><Check size={13} />{goal}<span>×</span></button>)}
              </div>
              <div className="goal-custom-entry">
                <input maxLength={100} value={customGoal} onChange={(event) => setCustomGoal(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addCustomEntry('careerGoals', customGoal, setCustomGoal); } }} placeholder="Add a personal career goal…" aria-label="Custom career goal" />
                <button type="button" className="goal-add-button" onClick={() => addCustomEntry('careerGoals', customGoal, setCustomGoal)}><Plus size={15} /> Add goal</button>
              </div>
            </section>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <section className="goal-card">
              <div className="goal-step-heading"><span>06</span><div><h2>Your existing skills</h2><p>Choose from varied skill areas, categorize each one, or add a custom skill.</p></div></div>
              {form.skills.length ? (
                <div className="universal-skill-list">
                  {form.skills.map((skill) => (
                    <div className="universal-skill-row" key={skill}>
                      <strong>{skill}</strong>
                      <label><span className="visually-hidden">Category for {skill}</span><select value={form.skillCategories[skill] || 'Domain-specific'} onChange={(event) => setForm((previous) => ({ ...previous, skillCategories: { ...previous.skillCategories, [skill]: event.target.value } }))}>{skillCategories.map((category) => <option key={category}>{category}</option>)}</select></label>
                      <label><span className="visually-hidden">Proficiency for {skill}</span><select value={form.skillProficiencies[skill] || 'Unassessed'} onChange={(event) => setForm((previous) => ({ ...previous, skillProficiencies: { ...previous.skillProficiencies, [skill]: event.target.value } }))}><option>Unassessed</option>{experienceOptions.map((level) => <option key={level}>{level}</option>)}</select></label>
                      <button type="button" className="universal-remove-skill" onClick={() => setForm((previous) => { const categories = { ...previous.skillCategories }; const proficiencies = { ...previous.skillProficiencies }; delete categories[skill]; delete proficiencies[skill]; return { ...previous, skills: previous.skills.filter((item) => item !== skill), skillCategories: categories, skillProficiencies: proficiencies }; })} aria-label={`Remove ${skill}`}>Remove</button>
                    </div>
                  ))}
                </div>
              ) : <p className="goal-muted">No current skills selected yet.</p>}
              <div className="goal-skill-options">
                {currentSkillOptions.map((skill) => <button type="button" className="goal-tag" key={skill.name} onClick={() => toggleCurrentSkill(skill)}><Plus size={13} />{skill.name}<small>{skill.category}</small></button>)}
              </div>
              <div className="goal-custom-entry universal-custom-skill">
                <input maxLength={50} value={customSkill} onChange={(event) => setCustomSkill(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addCustomEntry('skills', customSkill, setCustomSkill, customSkillCategory); } }} placeholder="Add a skill from any field…" aria-label="Custom current skill" />
                <select aria-label="Custom skill category" value={customSkillCategory} onChange={(event) => setCustomSkillCategory(event.target.value)}>{skillCategories.map((category) => <option key={category}>{category}</option>)}</select>
                <button type="button" className="goal-add-button" onClick={() => addCustomEntry('skills', customSkill, setCustomSkill, customSkillCategory)}><Plus size={15} /> Add skill</button>
              </div>
            </section>
            <section className="goal-card">
              <div className="goal-step-heading"><span>07</span><div><h2>Skills you want to develop</h2><p>Choose suggested skills or enter a custom learning goal.</p></div></div>
              <div className="goal-skill-options">
                {skillOptions.map((skill) => {
                  const selected = form.desiredSkills.some((item) => normalize(item) === normalize(skill.name));
                  return <button type="button" className={`goal-tag${selected ? ' selected' : ''}`} key={skill.name} onClick={() => toggleSelection('desiredSkills', skill.name)} aria-pressed={selected}>{selected ? <Check size={13} /> : <Plus size={13} />}{skill.name}<small>{skill.category}</small></button>;
                })}
                {form.desiredSkills.filter((goal) => !skillOptions.some((skill) => normalize(skill.name) === normalize(goal))).map((goal) => <button type="button" className="goal-tag selected" key={goal} onClick={() => toggleSelection('desiredSkills', goal)}><Check size={13} />{goal}<span>×</span></button>)}
              </div>
              <div className="goal-custom-entry">
                <input maxLength={50} value={customDesiredSkill} onChange={(event) => setCustomDesiredSkill(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addCustomEntry('desiredSkills', customDesiredSkill, setCustomDesiredSkill); } }} placeholder="Add a custom skill to learn…" aria-label="Custom desired skill" />
                <button type="button" className="goal-add-button" onClick={() => addCustomEntry('desiredSkills', customDesiredSkill, setCustomDesiredSkill)}><Plus size={15} /> Add skill</button>
              </div>
              <Link className="universal-skill-link" to="/skills">Manage your complete skill profile <ArrowRight size={15} /></Link>
            </section>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <section className="goal-card">
              <div className="goal-step-heading"><span>08</span><div><h2>How much experience do you have?</h2><p>Choose a level for the skills or career area you want to develop.</p></div></div>
              <div className="goal-inline-options">
                {experienceOptions.map((level) => <button type="button" className={`goal-level${form.experienceLevel === level ? ' selected' : ''}`} key={level} onClick={() => setForm((previous) => ({ ...previous, experienceLevel: level }))} aria-pressed={form.experienceLevel === level}><GraduationCap size={17} /><span>{level}</span>{form.experienceLevel === level ? <Check size={14} /> : null}</button>)}
              </div>
            </section>
            <section className="goal-card goal-preferences-grid">
              <div>
                <div className="goal-step-heading"><span>09</span><div><h2>Available learning time</h2><p>Make your plan achievable.</p></div></div>
                <div className="goal-inline-options time-options">
                  {learningTimeOptions.map((time) => <button type="button" className={`goal-level${form.dailyLearningTime === time ? ' selected' : ''}`} key={time} onClick={() => setForm((previous) => ({ ...previous, dailyLearningTime: time }))} aria-pressed={form.dailyLearningTime === time}><Clock3 size={15} /><span>{time}</span>{form.dailyLearningTime === time ? <Check size={13} /> : null}</button>)}
                </div>
              </div>
              <div>
                <div className="goal-step-heading"><span>10</span><div><h2>Preferred learning styles</h2><p>Select all that work for you.</p></div></div>
                <div className="goal-inline-options preference-options">
                  {preferenceOptions.map((preference) => <button type="button" className={`goal-level${form.learningPreferences.includes(preference) ? ' selected' : ''}`} key={preference} onClick={() => toggleSelection('learningPreferences', preference)} aria-pressed={form.learningPreferences.includes(preference)}><BookOpen size={15} /><span>{preference}</span>{form.learningPreferences.includes(preference) ? <Check size={13} /> : null}</button>)}
                </div>
              </div>
            </section>
          </>
        ) : null}

        <footer className="goal-submit-row universal-step-actions">
          {step === 0 ? <Link to="/dashboard" className="goal-later-link">Finish later</Link> : <button type="button" className="secondary-btn" onClick={() => { setError(''); setStep((previous) => Math.max(previous - 1, 0)); }}><ArrowLeft size={16} /> Back</button>}
          {step < 3 ? <button type="button" className="goal-submit-button" onClick={advanceStep}>Continue <ArrowRight size={17} /></button> : <button type="submit" className="goal-submit-button" disabled={saving}>{saving ? 'Saving your profile…' : 'Save profile and view dashboard'}<ArrowRight size={17} /></button>}
        </footer>
      </form>
    </div>
  );
};

export default OnboardingPage;
