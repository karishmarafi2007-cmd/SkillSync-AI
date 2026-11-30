import { useEffect, useRef, useState } from 'react';
import api from '../services/api';

const ChatbotPage = () => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [configured, setConfigured] = useState(false);
  const [checking, setChecking] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    api.get('/features/ai/status')
      .then(({ data }) => setConfigured(data.features.careerChat))
      .catch((requestError) => setError(requestError.response?.data?.message || 'Could not verify AI provider status.'))
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (event) => {
    event.preventDefault();
    const content = input.trim();
    if (!content || sending) return;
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
    <div className="page-shell">
      <div className="page-header"><div><span className="eyebrow">Career AI</span><h2>Ask for personalized career guidance</h2></div></div>
      <section className="panel-card chat-panel">
        <div className={configured ? 'provider-status available' : 'provider-status'}>
          {checking ? 'Checking Gemini connection…' : configured ? 'Gemini configured · responses use your saved skills and interests' : 'Gemini is not configured. Add GEMINI_API_KEY on the backend to enable AI chat.'}
        </div>
        <div className="chat-messages" aria-live="polite">
          {!messages.length ? <div className="chat-empty"><h3>What would you like to work toward?</h3><p>Ask about role skills, interview preparation, or a learning plan. The assistant does not access live job listings.</p></div> : null}
          {messages.map((message, index) => <div className={`chat-message ${message.role}`} key={`${message.role}-${index}`}><strong>{message.role === 'user' ? 'You' : 'SkillSync AI'}</strong><p>{message.content}</p></div>)}
          {sending ? <div className="chat-message assistant"><strong>SkillSync AI</strong><p>Thinking…</p></div> : null}
          <div ref={bottomRef} />
        </div>
        {error ? <p className="error-message" role="alert">{error}</p> : null}
        <form className="chat-form" onSubmit={sendMessage}>
          <textarea rows="2" maxLength="1200" value={input} onChange={(event) => setInput(event.target.value)} placeholder={configured ? 'Ask your career question…' : 'AI chat is unavailable until Gemini is configured.'} disabled={!configured || checking || sending} />
          <button type="submit" className="primary-btn" disabled={!configured || checking || sending || !input.trim()}>{sending ? 'Sending…' : 'Send'}</button>
        </form>
      </section>
    </div>
  );
};

export default ChatbotPage;
