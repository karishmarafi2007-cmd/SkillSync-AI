import { useEffect, useState } from 'react';
import { Award, BadgeCheck, ExternalLink, Printer, ShieldCheck } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import api from '../services/api';

const PASSING_SCORE = 80;

const CertificateDocument = ({ certificate }) => (
  <article className="certificate-sheet">
    <div className="certificate-emblem"><Award size={34} /></div>
    <span className="eyebrow">SkillSync AI · Certificate of achievement</span>
    <h1>Certificate of Completion</h1>
    <p className="certificate-intro">This certificate is proudly presented to</p>
    <p className="certificate-recipient">{certificate.recipientName}</p>
    <p className="certificate-copy">for demonstrating proficiency in</p>
    <h2>{certificate.category}</h2>
    <p className="certificate-copy">{certificate.difficulty} assessment · Score {certificate.score}%</p>
    <div className="certificate-footer">
      <div><span>Issued</span><strong>{new Date(certificate.issuedAt).toLocaleDateString()}</strong></div>
      <div><span>Credential ID</span><strong>{certificate.credentialId}</strong></div>
    </div>
    <p className="certificate-verification-note"><ShieldCheck size={15} /> Verifiable at SkillSync AI</p>
  </article>
);

const CertificatePage = () => {
  const { credentialId } = useParams();
  const isVerificationPage = Boolean(credentialId);
  const requestKey = isVerificationPage ? `verify:${credentialId}` : 'list';
  const [loadedData, setLoadedData] = useState({ key: '', loading: true, certificates: [], assessments: [] });
  const [busyAssessment, setBusyAssessment] = useState('');
  const [actionError, setActionError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    const request = isVerificationPage
      ? api.get(`/features/certificates/verify/${encodeURIComponent(credentialId)}`)
      : Promise.all([api.get('/features/certificates'), api.get('/features/assessment/history')]);

    request
      .then((response) => {
        if (!active) return;
        if (isVerificationPage) {
          setLoadedData({ key: requestKey, loading: false, certificate: response.data.certificate, certificates: [], assessments: [] });
        } else {
          const [certificateResponse, assessmentResponse] = response;
          setLoadedData({
            key: requestKey,
            loading: false,
            certificates: certificateResponse.data.certificates || [],
            assessments: assessmentResponse.data.assessments || [],
          });
        }
      })
      .catch((requestError) => {
        if (active) setLoadedData({
          key: requestKey,
          loading: false,
          certificates: [],
          assessments: [],
          error: requestError.response?.data?.message || 'Could not load certificate information.',
        });
      });
    return () => { active = false; };
  }, [credentialId, isVerificationPage, requestKey]);

  const dataIsCurrent = loadedData.key === requestKey;
  const loading = !dataIsCurrent || loadedData.loading;
  const error = dataIsCurrent ? loadedData.error : '';
  const certificates = dataIsCurrent ? loadedData.certificates : [];
  const assessments = dataIsCurrent ? loadedData.assessments : [];
  const verifiedCertificate = dataIsCurrent ? loadedData.certificate : null;

  const issuedAssessmentIds = new Set(certificates.map((certificate) => certificate.assessmentId));
  const availableAssessments = assessments.filter((assessment) => (
    assessment.assessmentType === 'technical-test'
      && assessment.matchScore >= PASSING_SCORE
      && !issuedAssessmentIds.has(String(assessment.id || assessment._id))
  ));

  const issueCertificate = async (assessment) => {
    const assessmentId = String(assessment.id || assessment._id);
    setBusyAssessment(assessmentId);
    setActionError('');
    setMessage('');
    try {
      const { data } = await api.post('/features/certificates', { assessmentId });
      setLoadedData((previous) => ({
        ...previous,
        certificates: [
          data.certificate,
          ...previous.certificates.filter((item) => item.credentialId !== data.certificate.credentialId),
        ],
      }));
      setMessage(`Certificate awarded for ${assessment.category}.`);
    } catch (requestError) {
      setActionError(requestError.response?.data?.message || 'Could not issue your certificate.');
    } finally {
      setBusyAssessment('');
    }
  };

  if (isVerificationPage) {
    return (
      <div className="page-shell certificate-verification-page">
        <div className="page-header">
          <div><span className="eyebrow">Credential verification</span><h2>Certificate verification</h2></div>
        </div>
        {loading ? <div className="loading-box" role="status">Verifying credential…</div> : null}
        {error ? <div className="error-message" role="alert">{error}</div> : null}
        {verifiedCertificate ? (
          <>
            <div className="certificate-verified-banner"><BadgeCheck size={19} /><span>This certificate is valid.</span></div>
            <CertificateDocument certificate={verifiedCertificate} />
            <div className="certificate-actions">
              <button type="button" className="primary-btn" onClick={() => window.print()}><Printer size={16} /> Print / Save as PDF</button>
              <Link className="secondary-btn" to="/"><ExternalLink size={16} /> SkillSync AI</Link>
            </div>
          </>
        ) : null}
      </div>
    );
  }

  return (
    <div className="page-shell certificate-center">
      <div className="page-header">
        <div><span className="eyebrow">Achievements</span><h2>Certificates</h2><p>Earn a verifiable certificate by scoring at least {PASSING_SCORE}% on an assessment.</p></div>
      </div>
      {error ? <p className="error-message" role="alert">{error}</p> : null}
      {actionError ? <p className="error-message" role="alert">{actionError}</p> : null}
      {message ? <p className="success-message" role="status">{message}</p> : null}
      {loading ? <div className="loading-box" role="status">Loading your certificates…</div> : (
        <>
          <section className="certificate-section">
            <div className="certificate-section-heading"><h3>Ready to claim</h3><span>{availableAssessments.length}</span></div>
            {availableAssessments.length ? (
              <div className="certificate-card-grid">
                {availableAssessments.map((assessment) => {
                  const id = String(assessment.id || assessment._id);
                  return (
                    <article className="panel-card certificate-claim-card" key={id}>
                      <span className="certificate-card-icon"><Award size={20} /></span>
                      <h4>{assessment.category}</h4>
                      <p>{assessment.difficulty} assessment · {new Date(assessment.assessedAt).toLocaleDateString()}</p>
                      <strong>{assessment.matchScore}%</strong>
                      <button type="button" className="primary-btn" onClick={() => issueCertificate(assessment)} disabled={busyAssessment === id}>
                        {busyAssessment === id ? 'Issuing…' : 'Claim certificate'}
                      </button>
                    </article>
                  );
                })}
              </div>
            ) : <div className="panel-card certificate-empty">Pass an assessment with at least {PASSING_SCORE}% to unlock a certificate here.</div>}
          </section>

          <section className="certificate-section">
            <div className="certificate-section-heading"><h3>Earned certificates</h3><span>{certificates.length}</span></div>
            {certificates.length ? (
              <div className="certificate-list">
                {certificates.map((certificate) => (
                  <article className="panel-card certificate-list-item" key={certificate.credentialId}>
                    <span className="certificate-card-icon"><BadgeCheck size={20} /></span>
                    <div><strong>{certificate.category}</strong><p>{certificate.difficulty} · {certificate.score}% · Issued {new Date(certificate.issuedAt).toLocaleDateString()}</p></div>
                    <Link className="secondary-btn" to={`/certificate/${encodeURIComponent(certificate.credentialId)}`}>View certificate</Link>
                  </article>
                ))}
              </div>
            ) : <div className="panel-card certificate-empty">Your awarded certificates will appear here.</div>}
          </section>
        </>
      )}
    </div>
  );
};

export default CertificatePage;
