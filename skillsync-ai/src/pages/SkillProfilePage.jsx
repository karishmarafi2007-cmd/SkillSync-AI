import { useEffect, useMemo, useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import api from '../services/api';

const categories = ['Technical', 'Creative', 'Communication', 'Professional', 'Leadership', 'Domain-specific'];
const proficiencyLevels = ['Unassessed', 'Beginner', 'Intermediate', 'Advanced'];
const initialForm = { name: '', category: 'Domain-specific', proficiency: 'Unassessed', experience: 0 };

const SkillProfilePage = () => {
  const [skills, setSkills] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    api.get('/skills')
      .then(({ data }) => { if (active) setSkills(data); })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Could not load your skills.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const groupedSkills = useMemo(() => categories.map((category) => ({
    category,
    skills: skills.filter((skill) => skill.category === category),
  })).filter((group) => group.skills.length), [skills]);

  const resetForm = () => {
    setForm(initialForm);
    setEditingId('');
  };

  const saveSkill = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);
    try {
      const request = editingId
        ? api.put(`/skills/${encodeURIComponent(editingId)}`, form)
        : api.post('/skills', form);
      const { data } = await request;
      setSkills((previous) => editingId
        ? previous.map((skill) => (skill.id || skill._id) === editingId ? data : skill)
        : [data, ...previous]);
      setMessage(editingId ? 'Skill updated.' : 'Skill added to your profile.');
      resetForm();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not save this skill.');
    } finally {
      setSaving(false);
    }
  };

  const editSkill = (skill) => {
    const id = String(skill.id || skill._id);
    setEditingId(id);
    setForm({
      name: skill.name,
      category: categories.includes(skill.category) ? skill.category : 'Domain-specific',
      proficiency: skill.proficiency || 'Unassessed',
      experience: skill.experience || 0,
    });
    setError('');
    setMessage('');
  };

  const removeSkill = async (skill) => {
    const id = String(skill.id || skill._id);
    setDeletingId(id);
    setError('');
    setMessage('');
    try {
      await api.delete(`/skills/${encodeURIComponent(id)}`);
      setSkills((previous) => previous.filter((item) => String(item.id || item._id) !== id));
      if (editingId === id) resetForm();
      setMessage(`${skill.name} removed from your profile.`);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not remove this skill.');
    } finally {
      setDeletingId('');
    }
  };

  return (
    <div className="page-shell universal-skill-page">
      <div className="page-header">
        <div><span className="eyebrow">Universal skill profile</span><h2>Your skills, across every field</h2><p>Track technical, creative, communication, professional, leadership, and domain-specific skills.</p></div>
      </div>
      {error ? <p className="error-message" role="alert">{error}</p> : null}
      {message ? <p className="success-message" role="status">{message}</p> : null}

      <form className="panel-card universal-skill-form" onSubmit={saveSkill}>
        <div className="universal-skill-form-heading">
          <span className="certificate-card-icon">{editingId ? <Pencil size={19} /> : <Plus size={19} />}</span>
          <div><h3>{editingId ? 'Edit skill' : 'Add a skill'}</h3><p>Use a custom skill name if it is not in the suggested list.</p></div>
        </div>
        <div className="universal-skill-fields">
          <label>Skill name<input required minLength={2} maxLength={60} value={form.name} onChange={(event) => setForm((previous) => ({ ...previous, name: event.target.value }))} placeholder="e.g. Financial modelling, patient care, or public speaking" /></label>
          <label>Skill category<select value={form.category} onChange={(event) => setForm((previous) => ({ ...previous, category: event.target.value }))}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
          <label>Proficiency<select value={form.proficiency} onChange={(event) => setForm((previous) => ({ ...previous, proficiency: event.target.value }))}>{proficiencyLevels.map((level) => <option key={level}>{level}</option>)}</select></label>
          <label>Years of experience<input type="number" min="0" max="60" step="1" value={form.experience} onChange={(event) => setForm((previous) => ({ ...previous, experience: Number(event.target.value) }))} /></label>
        </div>
        <div className="button-row">
          <button type="submit" className="primary-btn" disabled={saving}>{saving ? 'Saving…' : editingId ? <><Check size={15} /> Save changes</> : <><Plus size={15} /> Add skill</>}</button>
          {editingId ? <button type="button" className="secondary-btn" onClick={resetForm} disabled={saving}><X size={15} /> Cancel</button> : null}
        </div>
      </form>

      <section className="universal-skill-groups">
        {loading ? <div className="loading-box" role="status">Loading your saved skills…</div> : null}
        {!loading && !skills.length ? <div className="panel-card universal-skill-empty">No skills added yet. Add a skill above to start building your profile.</div> : null}
        {groupedSkills.map(({ category, skills: categorySkills }) => (
          <section className="panel-card universal-skill-group" key={category}>
            <div className="universal-skill-group-heading"><h3>{category}</h3><span>{categorySkills.length}</span></div>
            <div className="universal-skill-cards">
              {categorySkills.map((skill) => {
                const id = String(skill.id || skill._id);
                return (
                  <article className="universal-skill-card" key={id}>
                    <div><strong>{skill.name}</strong><span>{skill.proficiency || 'Unassessed'} · {skill.experience || 0} years</span></div>
                    <div className="universal-skill-card-actions">
                      <button type="button" className="secondary-btn" onClick={() => editSkill(skill)} aria-label={`Edit ${skill.name}`}><Pencil size={14} /> Edit</button>
                      <button type="button" className="universal-skill-delete" onClick={() => removeSkill(skill)} disabled={deletingId === id} aria-label={`Remove ${skill.name}`}><Trash2 size={15} />{deletingId === id ? 'Removing…' : 'Remove'}</button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </section>
    </div>
  );
};

export default SkillProfilePage;
