import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router';
import AppShell from '../components/AppShell';
import DashboardPage from '../features/DashboardPage';
import OperationsPages from '../features/OperationsPages';
import { DemoProvider } from '../state/demo';
import { AuthContext, type AuthValue, useAuth } from '../state/auth';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

function LandingPage() {
  return <main className="landing"><nav className="landing-nav"><a className="brand" href="/"><span className="brand-mark">B</span><span><strong>BrewMaster</strong><small>BREW SMARTER. MANAGE BETTER.</small></span></a><div><a href="#features">Features</a><a href="#workflow">How it works</a><Link className="button button-light" to="/login">Log in</Link><Link className="button button-primary" to="/login">Open the demo <span>→</span></Link></div></nav><section className="landing-hero"><div className="hero-copy"><span className="eyebrow"><i /> YOUR COFFEE SHOP, IN GOOD HANDS</span><h1>Make room for<br /><em>better mornings.</em></h1><p>One calm, clear workspace for your orders, team, menu, and the details that keep your coffee shop moving.</p><div className="hero-actions"><Link className="button button-primary button-large" to="/login">Explore your dashboard <span>→</span></Link><a className="text-link" href="#features">Take a look around ↓</a></div><div className="hero-proof"><span className="proof-avatars"><i>AM</i><i>DS</i><i>RK</i><i>+</i></span><span>Made for the people behind<br />your favorite cup.</span></div></div><div className="hero-visual" aria-label="Coffee illustration"><div className="coffee-sun"/><div className="floating-note note-sales"><small>Today's completed sales</small><strong>Live demo data</strong><span>Saved in this browser</span></div><div className="cup"><span>B</span></div><div className="saucer"/><div className="floating-note note-orders"><small>Shop operations</small><strong>One clear workspace</strong></div><span className="hero-caption">Good coffee. A little less admin.</span></div></section><section className="feature-strip" id="features"><div><b>▦</b><strong>See the whole day</strong><small>Sales and shop pulse at a glance</small></div><div><b>☷</b><strong>Keep service flowing</strong><small>Orders, menu, and stock together</small></div><div><b>♧</b><strong>Look after your people</strong><small>Customers and team in one place</small></div><div><b>▥</b><strong>Make thoughtful moves</strong><small>Useful trends without the clutter</small></div></section><section className="workflow" id="workflow"><div><span className="eyebrow">SIMPLE FROM THE FIRST CUP</span><h2>From first order<br />to closing time.</h2><p>Try the demo flow, move tickets through the bar, and see inventory update from recipes.</p></div><div className="workflow-steps"><p><b>01</b><span><strong>Open your demo workspace</strong><small>No real account needed.</small></span></p><p><b>02</b><span><strong>Take an order</strong><small>Send it to the kitchen display.</small></span></p><p><b>03</b><span><strong>See your records update</strong><small>Orders and stock stay saved in this browser.</small></span></p><Link className="button button-primary" to="/login">Open BrewMaster →</Link></div></section><footer className="landing-footer"><span>BrewMaster</span><span>Local demo workspace · No real business data</span></footer></main>;
}

function LoginPage() {
  const { signIn, signUp, signInDemo, backendConnected } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [storeName, setStoreName] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setFeedback(''); setError('');
    const result = mode === 'login' ? await signIn(email, password) : await signUp(email, password, storeName);
    setBusy(false);
    if (result.error) setError(result.error);
    if (result.message) setFeedback(result.message);
  };
  return <main className="login-screen"><Link className="back-link" to="/">← Back to home</Link><section className="login-card"><span className="brand-mark">B</span><span className="eyebrow">{backendConnected ? 'YOUR COFFEE SHOP, IN GOOD HANDS' : 'LOCAL DEMO WORKSPACE'}</span><h1>{mode === 'login' ? 'Welcome back.' : 'Open your shop.'}</h1><p>{mode === 'login' ? 'Sign in to your BrewMaster workspace.' : 'Create your account and first shop workspace.'}</p>{backendConnected && <form className="stack-form auth-form" onSubmit={submit}>{mode === 'register' && <label className="form-field"><span>Shop name</span><input autoComplete="organization" value={storeName} onChange={(event) => setStoreName(event.target.value)} required minLength={2} maxLength={80} /></label>}<label className="form-field"><span>Email</span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label><label className="form-field"><span>Password</span><input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} /></label>{error && <p className="auth-error" role="alert">{error}</p>}{feedback && <p className="auth-success" role="status">{feedback}</p>}<button className="button button-primary button-large full-button" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'} <span>→</span></button><button type="button" className="text-button auth-toggle" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); setFeedback(''); }}>{mode === 'login' ? 'Create a shop account' : 'I already have an account'}</button></form>}<div className="demo-divider">{backendConnected ? 'OR EXPLORE FIRST' : 'DEMO ACCESS'}</div><button className="button button-light button-large full-button" onClick={signInDemo}>Continue with local demo <span>→</span></button><small>{backendConnected ? 'Demo data stays in this browser and is separate from your real account.' : 'Live sign-in is ready to configure. Demo changes stay in this browser.'}</small></section></main>;
}

function RequireAuth({ children }: { children: ReactNode }) { const { authenticated, loading } = useAuth(); return loading ? <main className="login-screen"><p>Loading your workspace…</p></main> : authenticated ? <>{children}</> : <Navigate to="/login" replace />; }

export default function App() {
  const [authenticated, setAuthenticated] = useState(() => localStorage.getItem('brewmaster-auth') === 'yes');
  const [email, setEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(supabase));
  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setAuthenticated(Boolean(data.session) || localStorage.getItem('brewmaster-auth') === 'yes');
      setEmail(data.session?.user.email ?? null); setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setEmail(session?.user.email ?? null);
      if (session) { setAuthenticated(true); localStorage.removeItem('brewmaster-auth'); }
      else if (localStorage.getItem('brewmaster-auth') !== 'yes') setAuthenticated(false);
      setLoading(false);
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, []);
  const auth: AuthValue = {
    authenticated, loading, email, isDemo: !email && localStorage.getItem('brewmaster-auth') === 'yes', backendConnected: isSupabaseConfigured,
    signInDemo: () => { localStorage.setItem('brewmaster-auth', 'yes'); setAuthenticated(true); },
    signIn: async (userEmail, password) => {
      if (!supabase) return { error: 'Live sign-in is not configured yet. Use the local demo for now.' };
      const { error } = await supabase.auth.signInWithPassword({ email: userEmail, password });
      return error ? { error: error.message } : {};
    },
    signUp: async (userEmail, password, shopName) => {
      if (!supabase) return { error: 'Live sign-up is not configured yet.' };
      const { data, error } = await supabase.auth.signUp({ email: userEmail, password, options: { data: { store_name: shopName.trim() } } });
      if (error) return { error: error.message };
      return data.session ? {} : { message: 'Check your email to confirm your account, then sign in.' };
    },
    signOut: async () => {
      localStorage.removeItem('brewmaster-auth'); setAuthenticated(false); setEmail(null);
      if (supabase) await supabase.auth.signOut();
    },
  };
  return (
    <AuthContext.Provider value={auth}><DemoProvider><Routes>
      <Route path="/" element={authenticated ? <Navigate to="/dashboard" replace /> : <LandingPage />} />
      <Route path="/login" element={authenticated ? <Navigate to="/dashboard" replace /> : <LoginPage />} />
      <Route element={<RequireAuth><AppShell /></RequireAuth>}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/pos" element={<OperationsPages page="pos" />} />
        <Route path="/orders" element={<OperationsPages page="orders" />} />
        <Route path="/kitchen" element={<OperationsPages page="kitchen" />} />
        <Route path="/menu" element={<OperationsPages page="menu" />} />
        <Route path="/customers" element={<OperationsPages page="customers" />} />
        <Route path="/inventory" element={<OperationsPages page="inventory" />} />
        <Route path="/staff" element={<OperationsPages page="staff" />} />
        <Route path="/analytics" element={<OperationsPages page="analytics" />} />
        <Route path="/settings" element={<OperationsPages page="settings" />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes></DemoProvider></AuthContext.Provider>
  );
}
