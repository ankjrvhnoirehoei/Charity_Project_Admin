import React, { useEffect, useState } from 'react';
import api from '../api/client';
import Pagination from '../components/Pagination';
import ChartCard from '../components/ChartCard';

const localAdmin = JSON.parse(localStorage.getItem('admin') || 'null');

export default function Campaigns() {
  const [campaigns, setCampaigns] = useState([]);
  const [page, setPage] = useState(1);
  const [limit] = useState(12);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  // upload state
  const [uploadingId, setUploadingId] = useState(null);
  const [file, setFile] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);

  // chart data - simple donations by campaign (fetched from /admin/stats)
  const [chartData, setChartData] = useState([]);

  async function loadCampaigns(p = 1) {
    setLoading(true);
    try {
      const resp = await api.get('/admin/campaigns', { params: { page: p, limit } });
      setCampaigns(resp.data.campaigns || []);
      setTotal(resp.data.total || 0);
      setPage(p);
    } catch (err) {
      console.error(err);
      setCampaigns([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }

  async function loadChart() {
    try {
      const resp = await api.get('/admin/stats');
      const items = resp.data.chart?.donationsByCampaign || [];
      setChartData(items.map(i => ({ name: i.campName, value: i.total })));
    } catch (err) {
      console.error('chart load error', err);
    }
  }

  useEffect(() => {
    loadCampaigns(1);
    loadChart();
    // eslint-disable-next-line
  }, []);

  function canUploadToCampaign(camp) {
    if (!localAdmin) return false;
    if (localAdmin.role === 'topadmin') return true;
    // allow if campaign is hosted by admin and host id matches current admin
    if (camp.hostType === 'admin' && camp.host && camp.host._id && camp.host._id === localAdmin.id) return true;
    return false;
  }

  async function handleUploadSubmit(e, campaignId) {
    e.preventDefault();
    setUploadError('');
    if (!file) { setUploadError('Please pick a file'); return; }
    setUploadingId(campaignId);
    setUploadProgress(0);

    try {
      const form = new FormData();
      form.append('file', file);
      form.append('campaignId', campaignId);

      const resp = await api.post('/admin/visuals/upload', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: progressEvent => {
          if (progressEvent.total) {
            const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setUploadProgress(percent);
          }
        }
      });

      // success -> refresh campaign list and reset
      setFile(null);
      setUploadError('');
      setUploadingId(null);
      setUploadProgress(0);
      loadCampaigns(page);
    } catch (err) {
      console.error(err);
      setUploadError(err?.response?.data?.message || 'Upload failed');
      setUploadingId(null);
      setUploadProgress(0);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold">Campaigns</h1>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="col-span-2">
          <div className="grid grid-cols-1 gap-4">
            {loading ? <div>Loading campaigns...</div> : (campaigns.length === 0 ? <div>No campaigns</div> :
              campaigns.map(c => (
                <div className="bg-white rounded shadow p-4" key={c._id}>
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-semibold text-lg">{c.campName}</h3>
                      <div className="text-sm text-slate-500">{c.campDescription}</div>
                      <div className="text-xs text-slate-400 mt-2">Host: {c.hostType} {c.host ? (c.host.fullName || c.host.email || c.host._id) : '—'}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm text-slate-500">Goal</div>
                      <div className="font-semibold">{Number(c.totalGoal).toLocaleString()}</div>
                    </div>
                  </div>

                  {/* Upload form (visible only when allowed) */}
                  {canUploadToCampaign(c) && (
                    <form onSubmit={(e) => handleUploadSubmit(e, c._id)} className="mt-3 border-t pt-3">
                      <div className="flex gap-2 items-center">
                        <input type="file" accept="image/*,video/*" onChange={e=>setFile(e.target.files?.[0]||null)} />
                        <button type="submit" disabled={uploadingId === c._id} className="py-1 px-3 bg-slate-800 text-white rounded">
                          {uploadingId === c._id ? `Uploading ${uploadProgress}%` : 'Upload media'}
                        </button>
                      </div>
                      {uploadError && <div className="text-red-600 mt-2">{uploadError}</div>}
                    </form>
                  )}
                </div>
              ))
            )}
          </div>

          <Pagination page={page} total={total} limit={limit} onChange={loadCampaigns} />
        </div>

        <div>
          <ChartCard title="Top Campaign Donations" type="bar" data={chartData} dataKey="value" nameKey="name" height={300} />
        </div>
      </div>
    </div>
  );
}
