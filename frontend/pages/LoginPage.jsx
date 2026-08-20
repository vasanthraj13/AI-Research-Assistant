import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';

function LoginPage({ onStatus, onAuthSuccess }) {
  const location = useLocation();
  const [form, setForm] = useState({ email: location.state?.email || '', password: '' });
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const signupSuccess = location.state?.signupSuccess;

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      const response = await fetch('http://localhost:5000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: form.email.trim().toLowerCase(),
          password: form.password
        })
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Login failed.');
        return;
      }

      onAuthSuccess(data.user);
      onStatus(`Welcome back, ${data.user.name}.`);
      navigate('/');
    } catch (error) {
      setError('Could not reach the backend server.');
    }
  };

  return (
    <div className="mx-auto mt-8 max-w-md rounded-3xl border border-white/10 bg-slate-900/80 p-8 shadow-2xl shadow-black/30 backdrop-blur">
      <h2 className="text-2xl font-semibold text-white">Sign in</h2>
      <p className="mt-2 text-sm text-slate-400">Access your research workspace securely.</p>
      {signupSuccess && (
        <div className="mt-4 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-3 text-sm text-emerald-200">
          Account created successfully. Please sign in to continue.
        </div>
      )}
      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-slate-300">Email</span>
          <input type="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="w-full rounded-2xl border border-white/10 bg-slate-800/80 px-4 py-3 text-sm text-white outline-none ring-0 placeholder:text-slate-500" placeholder="you@company.com" />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-slate-300">Password</span>
          <input type="password" required value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} className="w-full rounded-2xl border border-white/10 bg-slate-800/80 px-4 py-3 text-sm text-white outline-none ring-0 placeholder:text-slate-500" placeholder="••••••••" />
        </label>
        {error && <p className="text-sm text-rose-400">{error}</p>}
        <button type="submit" className="w-full rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:from-cyan-400 hover:to-blue-500">Sign in</button>
      </form>
      <p className="mt-5 text-sm text-slate-400">
        New here? <Link to="/signup" className="font-semibold text-cyan-300">Create an account</Link>
      </p>
    </div>
  );
}

export default LoginPage;
