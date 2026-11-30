import { useEffect, useState } from 'react';
import api from '../services/api';

const defaultCareers = [
  'Frontend Developer', 'Data Analyst', 'Accountant', 'Financial Analyst',
  'Writer and Editor', 'Teacher', 'Registered Nurse', 'UX/UI Designer',
  'Civil Engineer', 'Marketing Specialist', 'Chef', 'Electrician',
];

const ResumePage = () => {
  const [selectedFile, setSelectedFile] = useState(null);
  const [targetCareer, setTargetCareer] = useState('');
  const [careers, setCareers] = useState(defaultCareers);
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [aiConfigured, setAIConfigured] = useState(false);
  const [aiStatusAvailable, setAIStatusAvailable] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      api.get('/users/profile'),
      api.get('/analysis/skills'),
      api.get('/features/ai/status'),
    ]).then(([profileResult, recommendationsResult, statusResult]) => {
      if (!active) return;
      const profile = profileResult.status === 'fulfilled' ? profileResult.value.data : {};
      const recommendations = recommendationsResult.status === 'fulfilled'
        ? recommendationsResult.value.data.recommendations || []
        : [];
      const options = [...new Set([
        profile.preferredCareer,
        ...recommendations.map((item) => item.recommendedCareer),
        ...defaultCareers,
      ].filter((career) => typeof career === 'string' && career.trim()))];
      setCareers(options);
      setTargetCareer(profile.preferredCareer || recommendations[0]?.recommendedCareer || '');
      setAIStatusAvailable(statusResult.status === 'fulfilled');
      setAIConfigured(statusResult.status === 'fulfilled'
        && Boolean(statusResult.value.data.features.resumeSuggestions));
    });
    return () => { active = false; };
  }, []);

  const handleFileChange = (event) => {
    setSelectedFile(event.target.files[0] || null);
    setResult(null);
    setError('');
    setNotice('');
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setError('Please choose a PDF or DOCX resume file.');
      return;
    }

    const extension = selectedFile.name.split('.').pop()?.toLowerCase();
    if (!['pdf', 'docx'].includes(extension)) {
      setError('Only PDF and DOCX resumes are accepted.');
      return;
    }
    if (selectedFile.size > 5 * 1024 * 1024) {
      setError('Resume must be 5 MB or smaller.');
      return;
    }

    const formData = new FormData();
    formData.append('resume', selectedFile);
    formData.append('targetCareer', targetCareer);

    try {
      setProcessing(true);
      setError('');
      const { data } = await api.post('/resumes/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(data.resume);
      setNotice(data.aiProviderWarning || '');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Resume upload failed.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="page-shell">
      <div className="page-header">
        <div>
          <span className="eyebrow">Resume analyzer</span>
          <h2>Check resume readiness for a role</h2>
        </div>
      </div>

      <div className="panel-card form-card">
        <p>Upload a text-based PDF or DOCX. Your resume file and extracted text are private to your account. The ATS score is a transparent keyword-and-section estimate, not a guarantee from a specific employer tracking system. {aiStatusAvailable ? aiConfigured ? 'Gemini resume suggestions are enabled.' : 'Gemini is not configured; analysis will use role-specific rules only.' : 'AI availability could not be verified; rule-based analysis may still be available.'}</p>
        <label>
          Target career
          <input
            list="resume-career-options"
            required
            maxLength="100"
            value={targetCareer}
            onChange={(event) => setTargetCareer(event.target.value)}
            placeholder="Choose or enter a career"
          />
          <datalist id="resume-career-options">
            {careers.map((career) => <option key={career}>{career}</option>)}
          </datalist>
        </label>
        <label className="upload-box">
          <input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={handleFileChange} />
          <span>{selectedFile ? selectedFile.name : 'Choose PDF or DOCX resume (max 5 MB)'}</span>
        </label>

        {error ? <p className="error-message" role="alert">{error}</p> : null}
        {notice ? <p className="warning-message" role="status">{notice}</p> : null}

        <button className="primary-btn" type="button" onClick={handleUpload} disabled={processing || !targetCareer.trim()}>
          {processing ? 'Extracting and analyzing...' : 'Upload & analyze'}
        </button>

        {result ? (
          <div className="resume-summary">
            <div className="ats-summary">
              <div>
                <span className="eyebrow">ATS readiness estimate</span>
                <h3>{result.atsScore === null || result.atsScore === undefined ? 'Unavailable' : `${result.atsScore}%`}</h3>
              </div>
              <p>{result.atsScore === null || result.atsScore === undefined
                ? 'No standard skill map exists for this role. A role-specific estimate is not available.'
                : result.analysisProvider === 'gemini-plus-rules' ? 'Gemini suggestions + transparent role checks' : 'Rule-based role keyword and section check'}</p>
            </div>
            <p><strong>File:</strong> {result.fileName}</p>
            <p><strong>Target role:</strong> {result.targetCareer}</p>
            <p><strong>Detected skills:</strong> {result.extractedSkills?.join(', ') || 'No listed skills detected'}</p>
            <p><strong>Education:</strong> {result.education}</p>
            <p><strong>Experience signals:</strong> {result.experience}</p>
            <div>
              <h4>Missing target skills to consider</h4>
              {result.atsScore === null || result.atsScore === undefined ? (
                <p>No standard skill map exists for this role, so missing requirements cannot be listed.</p>
              ) : result.missingSkills?.length ? (
                <div className="chip-list">{result.missingSkills.map((skill) => <span className="chip" key={skill}>{skill}</span>)}</div>
              ) : <p>No target skills were missing from the detected keyword set.</p>}
            </div>
            <div>
              <h4>Suggestions</h4>
              <ul className="suggestion-list">{result.suggestions?.map((suggestion) => <li key={suggestion}>{suggestion}</li>)}</ul>
            </div>
            {result.aiSummary ? <p><strong>AI review:</strong> {result.aiSummary}</p> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default ResumePage;
