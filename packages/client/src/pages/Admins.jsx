import React, { useEffect, useState } from 'react';
import api from '../api/client';
import Pagination from '../components/Pagination';

// get admin info from localStorage to handle simple RBAC
const localAdmin = JSON.parse(localStorage.getItem('admin') || 'null');

export default function Admins() {
  const [admins, setAdmins] = useState([]);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ email: '', password: '', role: 'localadmin', address: '' });
  const [error, setError] = useState('');

  async function load(p = 1) {
    setLoading(true);
    try {
      const resp = await api.get('/admin/admins', { params: { page: p, limit } });
      setAdmins(resp.data.admins || []);
      setTotal(resp.data.total || 0);
      setPage(p);
    } catch (err) {
      console.error(err);
      setAdmins([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(1);
    // eslint-disable-next-line
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    try {
      const resp = await api.post('/admin/admins', form);
      // append newly created admin to list and reset
      setAdmins(prev => [resp.data.admin, ...prev]);
      setForm({ email: '', password: '', role: 'localadmin', address: '' });
      setCreating(false);
    } catch (err) {
      console.error(err);
      setError(err?.response?.data?.message || 'Create failed');
    }
  }

  const canCreate = localAdmin?.role === 'topadmin';

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold">Admins</h1>
        {canCreate && <button onClick={() => setCreating(v => !v)} className="py-2 px-3 bg-slate-800 text-white rounded">{creating ? 'Close' : 'Create admin'}</button>}
      </div>

      {creating && canCreate && (
        <div className="bg-white p-4 rounded shadow mb-4">
          <form onSubmit={handleCreate} className="grid grid-cols-3 gap-3">
            <input placeholder="Email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} className="p-2 border rounded col-span-1" required />
            <input placeholder="Password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} className="p-2 border rounded col-span-1" required />
            <select value={form.role} onChange={e=>setForm({...form,role:e.target.value})} className="p-2 border rounded col-span-1">
              <option value="localadmin">Local Admin</option>
              <option value="topadmin">Top Admin</option>
            </select>
            <input placeholder="Address (for local admin)" value={form.address} onChange={e=>setForm({...form,address:e.target.value})} className="p-2 border rounded col-span-2" />
            <div className="col-span-1">
              <button type="submit" className="py-2 px-3 bg-green-600 text-white rounded">Create</button>
            </div>
            {error && <div className="text-red-600 col-span-3">{error}</div>}
          </form>
        </div>
      )}

      <div className="bg-white rounded shadow overflow-x-auto">
        <table className="min-w-full divide-y">
          <thead className="bg-slate-50">
            <tr>
              <th className="p-3 text-left text-sm">Email</th>
              <th className="p-3 text-left text-sm">Role</th>
              <th className="p-3 text-left text-sm">Address</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="3" className="p-4">Loading...</td></tr>
            ) : admins.length === 0 ? (
              <tr><td colSpan="3" className="p-4">No admins</td></tr>
            ) : admins.map(a => (
              <tr key={a.id} className="border-t">
                <td className="p-3">{a.email}</td>
                <td className="p-3">{a.role}</td>
                <td className="p-3">{a.address || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination page={page} total={total} limit={limit} onChange={load} />
    </div>
  );
}
