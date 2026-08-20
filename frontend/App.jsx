import { useEffect, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import UploadPanel from './components/UploadPanel';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import LogoutPage from './pages/LogoutPage';
import SignupPage from './pages/SignupPage';
import ResultPage from './pages/ResultPage';

function App() {
  const [status, setStatus] = useState('Ready to analyze documents.');
  const [user, setUser] = useState(() => {
    const storedUser = localStorage.getItem('currentUser');
    return storedUser ? JSON.parse(storedUser) : null;
  });

  useEffect(() => {
    const storedUser = localStorage.getItem('currentUser');
    setUser(storedUser ? JSON.parse(storedUser) : null);
  }, []);

  const handleAuthSuccess = (nextUser) => {
    if (nextUser) {
      localStorage.setItem('currentUser', JSON.stringify(nextUser));
    } else {
      localStorage.removeItem('currentUser');
    }
    setUser(nextUser);
  };

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.25),_transparent_35%),linear-gradient(135deg,_#020617_0%,_#0f172a_45%,_#111827_100%)] text-slate-100">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <header className="mb-6 rounded-2xl border border-white/10 bg-slate-900/80 px-5 py-4 shadow-2xl shadow-black/30 backdrop-blur">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="mb-1 text-sm font-semibold uppercase text-cyan-400">AI Research Platform</p>
                <h1 className="text-2xl font-semibold text-white">AI Research Assistant</h1>
                <p className="mt-1 text-sm text-slate-400">{status}</p>
              </div>
              <div className="flex items-center gap-3">
                {!user ? (
                  <>
                    <Link to="/login" className="rounded-full border border-sky-400/30 bg-sky-500/10 px-4 py-2 text-sm font-semibold text-sky-300 transition hover:bg-sky-500/20">Login</Link>
                    <Link to="/signup" className="rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:from-cyan-400 hover:to-blue-500">Signup</Link>
                  </>
                ) : (
                  <>
                    <span className="rounded-full border border-white/10 bg-white/10 px-3 py-2 text-sm font-medium text-slate-200">Hi, {user.name}</span>
                    <Link to="/logout" className="rounded-full border border-white/10 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:bg-white/10">Logout</Link>
                  </>
                )}
              </div>
            </div>
          </header>

          <Routes>
            <Route path="/login" element={<LoginPage onStatus={setStatus} onAuthSuccess={handleAuthSuccess} />} />
            <Route path="/signup" element={<SignupPage onStatus={setStatus} onAuthSuccess={handleAuthSuccess} />} />
            <Route path="/logout" element={<LogoutPage onStatus={setStatus} onAuthSuccess={handleAuthSuccess} />} />
            <Route path="/results/:feature" element={<ResultPage />} />
            <Route path="/" element={user ? <WorkspacePage user={user} status={status} onStatus={setStatus} /> : <Navigate to="/login" replace />} />
          </Routes>
        </div>
      </div>
    </BrowserRouter>
  );
}

function WorkspacePage({ user, status, onStatus }) {
  return (
    <div className="grid gap-3">
      <section className="rounded-3xl border border-cyan-500/20 bg-gradient-to-br from-cyan-600/20 via-slate-900 to-blue-900/40 p-6 shadow-2xl shadow-cyan-950/40">
        <p className="mb-2 text-sm font-semibold uppercase text-cyan-300">Executive Workspace</p>
        <h2 className="text-2xl font-semibold text-white">Welcome back, {user.name}</h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-300">{status}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {['Secure authentication', 'AI copilots', 'Document intelligence'].map((item) => (
            <span key={item} className="rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 text-sm font-medium text-cyan-100">{item}</span>
          ))}
        </div>
      </section>
      <UploadPanel onStatus={onStatus} onUploaded={() => window.dispatchEvent(new Event('documents-changed'))} />
      <HomePage user={user} onStatus={onStatus} />
    </div>
  );
}

export default App;
