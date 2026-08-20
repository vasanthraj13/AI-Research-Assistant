import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

function SignupPage({ onStatus }) {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      const response = await fetch('http://localhost:5000/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          password: form.password
        })
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Signup failed.');
        return;
      }

      onStatus(`Account created for ${data.user.name}. Please sign in.`);
      navigate('/login', { state: { signupSuccess: true, email: data.user.email } });
    } catch (error) {
      setError('Could not reach the backend server.');
    }
  };

  return (
    <div className="mx-auto mt-8 max-w-md rounded-3xl border border-white/10 bg-slate-900/80 p-8 shadow-2xl shadow-black/30 backdrop-blur">
      <h2 className="text-2xl font-semibold text-white">Create account</h2>
      <p className="mt-2 text-sm text-slate-400">Join the research workspace and start collaborating.</p>
      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-slate-300">Full name</span>
          <input type="text" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="w-full rounded-2xl border border-white/10 bg-slate-800/80 px-4 py-3 text-sm text-white outline-none ring-0 placeholder:text-slate-500" placeholder="Vasanth raj" />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-slate-300">Email</span>
          <input type="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="w-full rounded-2xl border border-white/10 bg-slate-800/80 px-4 py-3 text-sm text-white outline-none ring-0 placeholder:text-slate-500" placeholder="vasanth@gmail.com" />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-slate-300">Password</span>
          <input type="password" required value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} className="w-full rounded-2xl border border-white/10 bg-slate-800/80 px-4 py-3 text-sm text-white outline-none ring-0 placeholder:text-slate-500" placeholder="••••••••" />
        </label>
        {error && <p className="text-sm text-rose-400">{error}</p>}
        <button type="submit" className="w-full rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:from-cyan-400 hover:to-blue-500">Create account</button>
      </form>
      <p className="mt-5 text-sm text-slate-400">
        Already have an account? <Link to="/login" className="font-semibold text-cyan-300">Sign in</Link>
      </p>
    </div>
  );
}

export default SignupPage;
