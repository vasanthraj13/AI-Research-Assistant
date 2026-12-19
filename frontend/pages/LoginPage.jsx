import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { IconTerminal, IconArrowRight, IconAlertTriangle, IconCheck } from '../components/Icons';
import { API_URL } from '../src/config';

function LoginPage({ onStatus, onAuthSuccess }) {
  const location = useLocation();
  const [form, setForm] = useState({
    email: location.state?.email || '',
    password: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const signupSuccess = location.state?.signupSuccess;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: form.email.trim().toLowerCase(),
          password: form.password,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Authentication failed. Please verify credentials.');
        return;
      }

      onAuthSuccess(data.user);
      onStatus?.(`Welcome back, ${data.user.name}.`);
      navigate('/');
    } catch {
      setError('Could not connect to the backend API.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-140px)] items-center justify-center py-10 px-4">
      <div className="w-full max-w-sm space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
            <IconTerminal className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Sign in to Research-Assistant</h1>
          <p className="text-xs text-slate-500">Access your Hybrid RAG library and academic workspace.</p>
        </div>

        {/* Card */}
        <div className="dev-card p-6 shadow-sm">
          {signupSuccess && (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
              <IconCheck className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>Account created successfully. Please sign in below.</span>
            </div>
          )}

          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <IconAlertTriangle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Work Email
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="researcher@university.edu"
                className="w-full dev-input px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="••••••••"
                className="w-full dev-input px-3 py-2 text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full dev-btn-primary py-2 text-xs font-medium"
            >
              <span>{loading ? 'Authenticating...' : 'Sign in'}</span>
              <IconArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>

          <div className="mt-5 border-t border-slate-200 pt-4 text-center text-xs text-slate-500">
            Don't have an account?{' '}
            <Link to="/signup" className="text-blue-600 hover:text-blue-700 font-medium">
              Create one
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
