import React, { useEffect, useState } from 'react';
import api from '../api/client';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    api.get('/admin/stats')
      .then(res => {
        if (!mounted) return;
        setStats(res.data);
      })
      .catch(err => {
        console.error(err);
        setError(err?.response?.data?.message || 'Failed to load stats');
      })
      .finally(()=> mounted && setLoading(false));
    return () => { mounted = false; };
  }, []);

  if (loading) return <div>Loading...</div>;
  if (error) return <div className="text-red-600">{error}</div>;
  if (!stats) return <div>No data</div>;

  const chartData = (stats.chart?.donationsByCampaign || []).map(item => ({
    name: item.campName,
    total: item.total
  }));

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Dashboard</h1>
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="p-4 bg-white rounded shadow">
          <div className="text-sm text-slate-500">Users</div>
          <div className="text-xl font-semibold">{stats.usersCount}</div>
        </div>
        <div className="p-4 bg-white rounded shadow">
          <div className="text-sm text-slate-500">Admins</div>
          <div className="text-xl font-semibold">{stats.adminsCount}</div>
        </div>
        <div className="p-4 bg-white rounded shadow">
          <div className="text-sm text-slate-500">Campaigns</div>
          <div className="text-xl font-semibold">{stats.campaignsCount}</div>
        </div>
        <div className="p-4 bg-white rounded shadow">
          <div className="text-sm text-slate-500">Total Donations</div>
          <div className="text-xl font-semibold">{stats.totalDonations?.toLocaleString?.() ?? stats.totalDonations}</div>
        </div>
      </div>

      <div className="bg-white rounded shadow p-4">
        <h2 className="font-semibold mb-3">Top Campaign Donations</h2>
        {chartData.length === 0 ? (
          <div>No donation data</div>
        ) : (
          <div style={{ height: 300 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="total" name="Total (VND)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
