import React, { useEffect, useState } from 'react';
import api from '../api/client';
import Pagination from '../components/Pagination';

export default function Users() {
  const [users, setUsers] = useState([]);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  async function load(p = 1) {
    setLoading(true);
    try {
      const resp = await api.get('/admin/users', { params: { page: p, limit } });
      setUsers(resp.data.users || []);
      setTotal(resp.data.total || 0);
      setPage(p);
    } catch (err) {
      console.error(err);
      setUsers([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(1);
    // eslint-disable-next-line
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Users</h1>
      <div className="bg-white rounded shadow overflow-x-auto">
        <table className="min-w-full divide-y">
          <thead className="bg-slate-50">
            <tr>
              <th className="p-3 text-left text-sm">Name</th>
              <th className="p-3 text-left text-sm">Email</th>
              <th className="p-3 text-left text-sm">Address</th>
              <th className="p-3 text-right text-sm">Credit</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="4" className="p-4">Loading...</td></tr>
            ) : users.length === 0 ? (
              <tr><td colSpan="4" className="p-4">No users</td></tr>
            ) : users.map(u => (
              <tr key={u.id} className="border-t">
                <td className="p-3">{u.fullName || '—'}</td>
                <td className="p-3">{u.email || '—'}</td>
                <td className="p-3">{u.address || '—'}</td>
                <td className="p-3 text-right">{u.credit?.toLocaleString?.() ?? u.credit}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination page={page} total={total} limit={limit} onChange={load} />
    </div>
  );
}
