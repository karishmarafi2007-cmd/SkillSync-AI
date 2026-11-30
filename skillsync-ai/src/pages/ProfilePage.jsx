import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getProfileImageUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';

const ProfilePage = () => {
  const { updateProfile, syncUser } = useAuth();
  const [profile, setProfile] = useState({ name: '', education: '', interests: [], email: '', profileImage: '' });
  const [history, setHistory] = useState([]);
  const [savedCareers, setSavedCareers] = useState([]);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const [profileResponse, historyResponse, careersResponse] = await Promise.all([
          api.get('/users/profile'),
          api.get('/features/assessment/history'),
          api.get('/features/careers/saved'),
        ]);
        setProfile({ ...profileResponse.data, interests: profileResponse.data.interests || [] });
        setHistory(historyResponse.data.assessments || []);
        setSavedCareers(careersResponse.data.recommendations || []);
      } catch (requestError) {
        setError(requestError.response?.data?.message || 'Could not load your profile data.');
      }
    };
    loadProfile();
  }, []);

  const saveProfile = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const interests = typeof profile.interests === 'string'
        ? profile.interests.split(',').map((item) => item.trim()).filter(Boolean)
        : profile.interests;
      const data = await updateProfile({
        name: profile.name,
        education: profile.education,
        interests,
      });
      setProfile({ ...data, interests: data.interests || [] });
      setEditing(false);
      setMessage('Profile updated successfully.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const uploadAvatar = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setError('Choose a PNG, JPEG, or WebP image no larger than 2 MB.');
      event.target.value = '';
      return;
    }
    const formData = new FormData();
    formData.append('avatar', file);
    setUploading(true);
    setError('');
    setMessage('');
    try {
      const { data } = await api.post('/users/profile/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setProfile((previous) => ({ ...previous, ...data.profile }));
      syncUser(data.profile);
      setMessage('Profile picture updated.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not upload profile picture.');
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  return (
    <div className="page-shell">
      <div className="page-header"><div><span className="eyebrow">Profile</span><h2>Manage your career profile</h2></div></div>
      {error ? <p className="error-message" role="alert">{error}</p> : null}
      {message ? <p className="success-message" role="status">{message}</p> : null}

      <div className="profile-layout">
        <section className="panel-card form-card profile-card">
          <div className="profile-picture-row">
            {profile.profileImage ? <img className="profile-avatar" src={getProfileImageUrl(profile.profileImage)} alt="Your profile" /> : <div className="profile-avatar placeholder-avatar">{profile.name?.[0]?.toUpperCase() || 'S'}</div>}
            <label className="secondary-btn upload-avatar">
              {uploading ? 'Uploading…' : 'Change photo'}
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={uploadAvatar} disabled={uploading} />
            </label>
          </div>
          {editing ? (
            <form className="form-card" onSubmit={saveProfile}>
              <label>Name<input maxLength="80" required value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} /></label>
              <label>Education<input maxLength="160" value={profile.education || ''} onChange={(event) => setProfile({ ...profile, education: event.target.value })} /></label>
              <label>Interests (comma separated)<input value={Array.isArray(profile.interests) ? profile.interests.join(', ') : profile.interests} onChange={(event) => setProfile({ ...profile, interests: event.target.value })} /></label>
              <div className="button-row">
                <button className="primary-btn" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</button>
                <button className="secondary-btn" type="button" onClick={() => setEditing(false)}>Cancel</button>
              </div>
            </form>
          ) : (
            <>
              <div className="profile-row"><strong>Name</strong><span>{profile.name}</span></div>
              <div className="profile-row"><strong>Email</strong><span>{profile.email}</span></div>
              <div className="profile-row"><strong>Education background</strong><span>{profile.educationBackground || profile.education || 'Not provided'}</span></div>
              <div className="profile-row"><strong>Current course</strong><span>{profile.currentCourse || 'Not provided'}</span></div>
              <div className="profile-row"><strong>Career stage</strong><span>{profile.careerStage || 'Not provided'}</span></div>
              <div className="profile-row"><strong>Interests</strong><span>{(profile.interests || []).join(', ') || 'No interests added'}</span></div>
              <button className="secondary-btn" type="button" onClick={() => setEditing(true)}>Edit profile</button>
            </>
          )}
        </section>

        <section className="panel-card form-card">
          <h3>Assessment history</h3>
          {history.length ? history.slice(0, 8).map((attempt) => (
            <article className="history-item" key={attempt._id || attempt.id}>
              <div><strong>{attempt.assessmentType === 'technical-test' ? `${attempt.category} test` : attempt.selectedCareer || 'Career profile'}</strong><p>{new Date(attempt.assessedAt).toLocaleDateString()}</p></div>
              <span className="score-pill">{attempt.matchScore === null || attempt.matchScore === undefined ? 'Not mapped' : `${attempt.matchScore}%`}</span>
            </article>
          )) : <p>No assessments have been saved yet.</p>}
        </section>
      </div>

      <section className="panel-card form-card career-goals-profile">
        <div className="career-goals-profile-heading">
          <div><h3>Career goals and learning preferences</h3><p>Used to personalize your career matches and study roadmap.</p></div>
          <Link className="secondary-btn" to="/onboarding">{profile.onboardingCompleted ? 'Edit preferences' : 'Set career goals'}</Link>
        </div>
        {profile.onboardingCompleted ? (
          <div className="career-goals-profile-grid">
            <div><span>Career domains</span><strong>{(profile.careerDomains || []).join(', ') || 'Not set'}</strong></div>
            <div><span>Experience level</span><strong>{profile.experienceLevel}</strong></div>
            <div><span>Preferred career</span><strong>{profile.preferredCareer}</strong></div>
            <div className="career-goals-profile-wide"><span>Career goals</span><strong>{(profile.careerGoals || []).join(', ') || 'No goals added yet'}</strong></div>
            <div><span>Daily study time</span><strong>{profile.dailyLearningTime}</strong></div>
            <div><span>Learning preferences</span><strong>{(profile.learningPreferences || []).join(', ') || 'Not set'}</strong></div>
            <div className="career-goals-profile-wide"><span>Skills to learn</span><strong>{(profile.desiredSkills || []).join(', ') || 'No learning goals added yet'}</strong></div>
          </div>
        ) : <p>Set your interests, current skills, and preferred learning style to personalize your experience.</p>}
        <Link className="secondary-btn universal-profile-skill-link" to="/skills">Manage categorized skills</Link>
      </section>

      <section className="panel-card form-card saved-careers">
        <h3>Saved career recommendations</h3>
        {savedCareers.length ? <div className="chip-list">{savedCareers.map((item) => <span className="chip selected" key={item._id || item.id || item.recommendedCareer}>{item.recommendedCareer} · {item.matchScore}%</span>)}</div> : <p>Save a career match from the Careers page to keep it here.</p>}
      </section>
    </div>
  );
};

export default ProfilePage;
