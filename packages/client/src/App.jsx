import React from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import LoginPage from './pages/Login';
import Dashboard from './pages/Dashboard';
import axiosClient from './api/client';

import Users from './pages/Users';
import Campaigns from './pages/Campaigns';
import Admins from './pages/Admins';
import Donations from './pages/Donations';
import Visuals from './pages/Visuals';

/**
 * Simple auth helpers (localStorage)
 */
export function getAccessToken() {
  return localStorage.getItem('accessToken');
}
export function getRefreshToken() {
  return localStorage.getItem('refreshToken');
}
export function setTokens({ accessToken, refreshToken }) {
  if (accessToken) localStorage.setItem('accessToken', accessToken);
  if (refreshToken) localStorage.setItem('refreshToken', refreshToken);
}
export function clearTokens() {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('admin');
}

function Sidebar({ onLogout }) {
  return (
    <aside className="w-64 bg-slate-800 text-white min-h-screen p-4">
      <div className="text-2xl font-bold mb-6">Charity Admin</div>
      <nav className="flex flex-col gap-2">
        <a href="/dashboard" className="block py-2 px-3 rounded hover:bg-slate-700">Dashboard</a>
        <a href="/users" className="block py-2 px-3 rounded hover:bg-slate-700">Users</a>
        <a href="/campaigns" className="block py-2 px-3 rounded hover:bg-slate-700">Campaigns</a>
        <a href="/admins" className="block py-2 px-3 rounded hover:bg-slate-700">Admins</a>
        <a href="/donations" className="block py-2 px-3 rounded hover:bg-slate-700">Donations</a>
        <a href="/visuals" className="block py-2 px-3 rounded hover:bg-slate-700">Visuals</a>
        <button
          onClick={onLogout}
          className="mt-6 py-2 px-3 bg-red-600 rounded hover:bg-red-500"
        >
          Logout
        </button>
      </nav>
    </aside>
  );
}

/** ProtectedRoute: checks local access token presence and redirects to /login if missing */
function ProtectedRoute({ children }) {
  const accessToken = getAccessToken();
  if (!accessToken) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

export default function App() {
  const navigate = useNavigate();

  async function handleLogout() {
    // call server logout optionally
    try {
      const rt = getRefreshToken();
      if (rt) {
        await axiosClient.post('/admin/auth/logout', { refreshToken: rt }).catch(()=>{});
      }
    } catch (e) {
      // ignore
    }
    clearTokens();
    navigate('/login');
  }

  return (
    <div className="min-h-screen flex">
      <Sidebar onLogout={handleLogout} />
      <main className="flex-1 p-6 bg-slate-50 min-h-screen">
        <Routes>
          <Route path="/login" element={<LoginPage onLoginSuccess={() => navigate('/dashboard')} />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          {/* placeholders for other pages */}
          <Route path="/users" element={<ProtectedRoute><Users /></ProtectedRoute>} />
          <Route path="/campaigns" element={<ProtectedRoute><Campaigns /></ProtectedRoute>} />
          <Route path="/admins" element={<ProtectedRoute><Admins /></ProtectedRoute>} />
          <Route path="/donations" element={<ProtectedRoute><Donations /></ProtectedRoute>} />
          <Route path="/visuals" element={<ProtectedRoute><Visuals /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </main>
    </div>
  );
}
