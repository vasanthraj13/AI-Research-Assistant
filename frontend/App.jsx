import { useEffect, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import LogoutPage from './pages/LogoutPage';
import SignupPage from './pages/SignupPage';
import ResultPage from './pages/ResultPage';
import { IconLogOut, IconTerminal } from './components/Icons';

function NavigationBar({ user, status }) {
  const location = useLocation();
  const isAuthPage = location.pathname === '/login' || location.pathname === '/signup';

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
      <div className="mx-auto flex h-15 max-w-7xl items-center justify-between px-4 py-2.5 sm:px-6 lg:px-8">
        {/* Brand */}
        <div className="flex items-center gap-4">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-600/20 group-hover:scale-105 transition">
              <IconTerminal className="h-4 w-4" />
            </div>
            <div className="flex flex-col leading-none">
              <span className="text-sm font-semibold tracking-tight text-slate-900">
                Research-Assistant
              </span>
              <span className="text-[10px] text-slate-500 mt-0.5 font-medium">
                Academic Intelligence
              </span>
            </div>
          </Link>

          {/* Status pill */}
          <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-slate-50 border border-slate-200/80 text-xs text-slate-500">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span className="truncate max-w-xs text-[11px] font-medium text-slate-600">
              {status}
            </span>
          </div>
        </div>

        {/* User profile / Auth actions */}
        <div className="flex items-center gap-3">
          {!user ? (
            !isAuthPage && (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition"
                >
                  Sign in
                </Link>
                <Link to="/signup" className="dev-btn-primary text-xs py-1.5 px-3.5">
                  Get Started
                </Link>
              </div>
            )
          ) : (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-white border border-slate-200 shadow-sm text-xs">
                <div className="h-6 w-6 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center text-[11px] uppercase font-semibold">
                  {user.name ? user.name[0] : 'U'}
                </div>
                <span className="font-medium text-slate-700 max-w-[140px] truncate">
                  {user.name}
                </span>
              </div>

              <Link
                to="/logout"
                className="p-2 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition"
                title="Sign out"
              >
                <IconLogOut className="h-4 w-4" />
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function App() {
  const [status, setStatus] = useState('Workspace ready.');
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('currentUser');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    try {
      const stored = localStorage.getItem('currentUser');
      setUser(stored ? JSON.parse(stored) : null);
    } catch {
      setUser(null);
    }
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
      <div className="min-h-screen flex flex-col text-slate-900 font-sans">
        <NavigationBar user={user} status={status} />

        <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <Routes>
            <Route
              path="/login"
              element={<LoginPage onStatus={setStatus} onAuthSuccess={handleAuthSuccess} />}
            />
            <Route
              path="/signup"
              element={<SignupPage onStatus={setStatus} onAuthSuccess={handleAuthSuccess} />}
            />
            <Route
              path="/logout"
              element={<LogoutPage onStatus={setStatus} onAuthSuccess={handleAuthSuccess} />}
            />
            <Route path="/results/:feature" element={<ResultPage />} />
            <Route
              path="/"
              element={
                user ? (
                  <HomePage user={user} onStatus={setStatus} />
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
