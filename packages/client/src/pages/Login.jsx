import React, { useState } from 'react';
import api from '../api/client';
import { setTokens } from '../App';

export default function LoginPage({ onLoginSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setErr('');
    setLoading(true);
    try {
      const resp = await api.post('/admin/auth/login', { email, password });
      const { accessToken, refreshToken, admin } = resp.data;
      setTokens({ accessToken, refreshToken });
      localStorage.setItem('admin', JSON.stringify(admin));
      if (onLoginSuccess) onLoginSuccess();
    } catch (error) {
      console.error(error);
      setErr(error?.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md mx-auto mt-24 bg-white p-8 rounded shadow">
      <h2 className="text-2xl font-bold mb-4">Admin Login</h2>
      {err && <div className="mb-4 text-red-600">{err}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm">Email</label>
          <input value={email} onChange={e=>setEmail(e.target.value)} type="email" className="w-full border rounded p-2" required />
        </div>
        <div>
          <label className="block text-sm">Password</label>
          <input value={password} onChange={e=>setPassword(e.target.value)} type="password" className="w-full border rounded p-2" required />
        </div>
        <button type="submit" disabled={loading} className="w-full py-2 bg-slate-800 text-white rounded">
          {loading ? 'Logging in...' : 'Log in'}
        </button>
      </form>
    </div>
  );
}
