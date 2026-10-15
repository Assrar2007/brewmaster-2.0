import { NavLink, Outlet } from 'react-router';
import { useRef, useState } from 'react';
import { useAuth } from '../state/auth';
import { useDemo, money } from '../state/demo';
import { supabase } from '../lib/supabase';

type RecognitionEvent = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type RecognitionErrorEvent = { error: string };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type RecognitionConstructor = new () => Recognition;

const links = [
  ['dashboard', 'Overview'],
  ['pos', 'Point of sale'],
  ['orders', 'Orders'],
  ['kitchen', 'Kitchen display'],
  ['menu', 'Menu'],
  ['customers', 'Customers'],
  ['inventory', 'Inventory'],
  ['staff', 'Staff'],
  ['analytics', 'Analytics'],
  ['settings', 'Settings'],
] as const;

export default function AppShell() {
  const { signOut, isDemo, email } = useAuth();
  const { data } = useDemo();
  const [copilot, setCopilot] = useState(false);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('Ask about sales, stock, popular items, or shop performance.');
  const [asking, setAsking] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState('');
  const recognitionRef = useRef<Recognition | null>(null);
  const speakAfterAnswer = useRef(false);
  const speak = (text: string) => {
    if (!('speechSynthesis' in window)) { setVoiceNotice('Spoken replies are not supported in this browser.'); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-IN';
    window.speechSynthesis.speak(utterance);
  };
  const deliverAnswer = (text: string) => {
    const cleanText = text
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/__(.*?)__/g, '$1')
      .replace(/`([^`]*)`/g, '$1')
      .replace(/\btrackedIngredients\b/gi, 'live inventory items')
      .replace(/\blowStock\b/gi, 'low-stock items')
      .replace(/\bcompletedOrdersLast7Days\b/gi, 'orders completed in the last 7 days')
      .replace(/\bsalesLast7Days\b/gi, 'sales in the last 7 days')
      .replace(/\bavailableProducts\b/gi, 'available menu items')
      .replace(/\*/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    setAnswer(cleanText);
    if (speakAfterAnswer.current) speak(cleanText);
    speakAfterAnswer.current = false;
  };
  const startVoice = () => {
    const speechWindow = window as Window & { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
    const SpeechRecognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!SpeechRecognition) { setVoiceNotice('Voice input is not supported here. Try the latest Chrome or Edge browser.'); return; }
    if (listening) { recognitionRef.current?.stop(); setListening(false); return; }
    setVoiceNotice('');
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-IN';
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript?.trim();
      if (!transcript) { setVoiceNotice('I didn’t catch that. Tap the microphone and try again.'); return; }
      setQuestion(transcript);
      setVoiceNotice(`Heard: “${transcript}”`);
      speakAfterAnswer.current = true;
      void ask(transcript);
    };
    recognition.onerror = (event) => {
      speakAfterAnswer.current = false;
      const messages: Record<string, string> = {
        'not-allowed': 'Microphone blocked. Allow it for this site in your browser’s address-bar permissions.',
        'service-not-allowed': 'Browser speech recognition is unavailable. Try Chrome or Edge, or type your question.',
        'audio-capture': 'No microphone was found. Check Windows microphone access and your selected input device.',
        'no-speech': 'No speech detected. Tap Ask by voice and start speaking right away.',
        network: 'The browser speech service could not connect. Check internet access or type your question.',
        aborted: 'Listening was cancelled. Tap Ask by voice to try again.',
      };
      setVoiceNotice(messages[event.error] || `Voice input stopped (${event.error}). Try again or type your question.`);
    };
    recognition.onstart = () => { setListening(true); setVoiceNotice('Listening… speak your question now.'); };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    try { recognition.start(); setListening(true); }
    catch { setListening(false); setVoiceNotice('Could not start the microphone. Check browser permissions and try again.'); }
  };
  const ask = async (text: string) => {
    const prompt = text.trim();
    if (prompt.length < 2 || asking) return;
    setAsking(true);
    const q = text.toLowerCase();
    if (isDemo) {
      const completed = data.orders.filter((order) => order.status === 'Completed');
      if (/stock|inventory|restock/.test(q)) { const low = data.inventory.filter((item) => item.qty <= item.threshold); deliverAnswer(low.length ? `Demo data: at or below reorder level: ${low.map((item) => `${item.name} (${item.qty} ${item.unit})`).join(', ')}.` : 'Demo data: all tracked items are above reorder level.'); }
      else if (/sale|revenue|money/.test(q)) deliverAnswer(`Demo data: ${money(completed.reduce((sum, order) => sum + order.amount, 0))} from ${completed.length} completed sample orders in this browser.`);
      else if (/staff|shift|team/.test(q)) deliverAnswer(`Demo data: ${data.staff.filter((person) => person.status === 'On shift').length} team members are marked on shift.`);
      else deliverAnswer('This is a local rule-based demo. Sign in to a connected shop account to use Gemini with live shop metrics.');
      setAsking(false);
      return;
    }
    if (!supabase) { setAnswer('Supabase is not configured in this build.'); setAsking(false); return; }
    try {
      const [{ data: sessionResult }, { data: store, error: storeError }] = await Promise.all([
        supabase.auth.getSession(),
        supabase.from('stores').select('id').order('created_at', { ascending: true }).limit(1).maybeSingle(),
      ]);
      if (!sessionResult.session) { deliverAnswer('Your session expired. Sign in again to use Gemini.'); return; }
      if (storeError || !store?.id) { deliverAnswer(storeError?.message || 'No shop is linked to this account yet.'); return; }
      const response = await fetch('/api/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionResult.session.access_token}` },
        body: JSON.stringify({ storeId: store.id, question: prompt }),
      });
      const result = await response.json().catch(() => ({})) as { answer?: string; error?: string };
      if (!response.ok) { deliverAnswer(result.error || 'Gemini could not answer right now.'); return; }
      deliverAnswer(result.answer || 'Gemini returned an empty answer.');
    } catch {
      deliverAnswer('Could not reach the BrewMaster copilot. Check your connection and try again.');
    } finally {
      setAsking(false);
    }
  };
  return (
    <div className="workspace">
      <aside className="sidebar" aria-label="Workspace navigation">
        <a className="brand" href="/dashboard" aria-label="BrewMaster dashboard">
          <span className="brand-mark" aria-hidden="true">B</span>
          <span><strong>BrewMaster</strong><small>SHOP OPERATIONS</small></span>
        </a>
        <div className="shop-card"><span className="shop-avatar">B</span><span><strong>{isDemo ? 'Bean & Bloom' : 'Your shop'}</strong><small>{isDemo ? 'Demo workspace' : 'Connected account'}</small></span></div>
        <p className="nav-label">WORKSPACE</p>
        <nav className="nav-list">
          {links.map(([path, label]) => (
            <NavLink className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`} key={path} to={`/${path}`}>
              <span className="nav-mark" aria-hidden="true">·</span>{label}
            </NavLink>
          ))}
        </nav>
        <p className="sidebar-note">{isDemo ? 'Local demo workspace' : 'Dashboard connected · other modules are demo'}</p>
      </aside>
      <main className="main-area">
        <header className="topbar"><span>{isDemo ? <>{data.settings.shop} <small>· {data.settings.location}</small></> : 'BrewMaster workspace'}</span><div className="topbar-actions"><span className="demo-badge">{isDemo ? 'LOCAL DEMO' : 'ACCOUNT CONNECTED'}</span><button className="button button-light" onClick={() => setCopilot(true)}>{isDemo ? '✳ Demo copilot' : '✳ Gemini copilot'}</button><button className="button button-light" onClick={signOut}>Sign out</button></div></header>
        {!isDemo && email && <div className="notice live-setup-notice">Signed in as {email}. The dashboard reads your shop data from Supabase. POS, orders, menu, customers, inventory, staff, analytics, and settings are still local demo modules; do not enter real business, customer, or payment records there yet.</div>}
        <section className="page-content"><Outlet /></section>
      </main>
      {copilot && <div className="modal-backdrop" onClick={() => { if (!asking && !listening) setCopilot(false); }}><section className="modal-card copilot-card" role="dialog" aria-modal="true" aria-labelledby="copilot-title" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => { if (!asking && !listening) setCopilot(false); }} aria-label="Close" disabled={asking || listening}>×</button><span className="eyebrow">{isDemo ? 'VOICE DEMO · LOCAL SAMPLE DATA' : 'VOICE COPILOT · GEMINI + LIVE SHOP METRICS'}</span><h2 id="copilot-title">BrewMaster voice copilot</h2><p className="muted">Ask by voice or type. Gemini writes the answer; your browser reads it aloud. Voice input needs microphone permission and listens for one question at a time.</p><div className="copilot-answer" aria-live="polite">{asking ? 'Thinking…' : answer}</div><div className="voice-controls"><button className={`button ${listening ? 'button-primary' : 'button-light'}`} onClick={startVoice} disabled={asking} aria-pressed={listening}>{listening ? '■ Stop listening' : '🎙 Ask by voice'}</button><button className="button button-light" onClick={() => speak(answer)}>🔊 Read answer</button></div>{voiceNotice && <p className="auth-error" role="status">{voiceNotice}</p>}<div className="quick-questions">{['What should I restock?', 'How are sales?', 'What needs attention?'].map((q) => <button key={q} className="chip" disabled={asking || listening} onClick={() => { setQuestion(q); void ask(q); }}>{q}</button>)}</div><form onSubmit={(event) => { event.preventDefault(); void ask(question); }} className="copilot-form"><input value={question} onChange={(event) => setQuestion(event.target.value)} disabled={asking || listening} placeholder={isDemo ? 'Ask about the demo shop…' : 'Ask Gemini about your shop…'} /><button className="button button-primary" disabled={asking || listening || question.trim().length < 2}>{asking ? 'Thinking…' : 'Ask'}</button></form><p className="demo-caption">Voice uses your browser’s speech recognition and voice. Gemini receives the recognized words, not a live audio stream.</p></section></div>}
    </div>
  );
}
