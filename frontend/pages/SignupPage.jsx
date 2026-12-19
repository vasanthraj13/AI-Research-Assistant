import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { IconTerminal, IconArrowRight, IconAlertTriangle } from '../components/Icons';
import { API_URL } from '../src/config';

function SignupPage({ onStatus }) {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          password: form.password,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Signup failed.');
        return;
      }

      onStatus(`Account created for ${data.user.name}. Please sign in.`);
      navigate('/login', { state: { signupSuccess: true, email: data.user.email } });
    } catch {
      setError('Could not reach the FastAPI backend server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-140px)] items-center justify-center py-10 px-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
            <IconTerminal className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Create your account</h1>
          <p className="text-xs text-slate-500">Join the workspace and query your research corpus.</p>
        </div>

        <div className="dev-card p-6 shadow-sm">
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <IconAlertTriangle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Full name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full dev-input px-3 py-2 text-xs"
                placeholder="Your name"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full dev-input px-3 py-2 text-xs"
                placeholder="you@example.com"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Password</label>
              <input
                type="password"
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full dev-input px-3 py-2 text-xs"
                placeholder="At least 8 chars, upper, lower, number"
              />
            </div>

            <button type="submit" disabled={loading} className="w-full dev-btn-primary py-2 text-xs font-medium">
              <span>{loading ? 'Creating account...' : 'Create account'}</span>
              <IconArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>

          <div className="mt-5 border-t border-slate-200 pt-4 text-center text-xs text-slate-500">
            Already have an account?{' '}
            <Link to="/login" className="text-blue-600 hover:text-blue-700 font-medium">
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SignupPage;
