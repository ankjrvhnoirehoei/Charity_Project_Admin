import React, { useEffect, useState } from 'react';
import api from '../api/client';
import Pagination from '../components/Pagination';
import ConfirmModal from '../components/ConfirmModal';
import useAdmin from '../hooks/useAdmin';

const STATUS_OPTIONS = ['PENDING', 'SUCCESSFUL', 'FAILED', 'REFUNDED'];

export default function Donations() {
  const { admin, isTop } = useAdmin();
  const [donations, setDonations] = useState([]);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  // view modal
  const [viewed, setViewed] = useState(null);

  // update status modal
  const [statusTarget, setStatusTarget] = useState(null);
  const [newStatus, setNewStatus] = useState('PENDING');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const [error, setError] = useState('');

  async function load(p = 1) {
    setLoading(true);
    setError('');
    try {
      const resp = await api.get('/admin/donations', { params: { page: p, limit } });
      setDonations(resp.data.donations || []);
      setTotal(resp.data.total || 0);
      setPage(p);
    } catch (err) {
      console.error(err);
      setError(err?.response?.data?.message || 'Failed to load donations');
      setDonations([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(1);
    // eslint-disable-next-line
  }, []);

  function openView(d) {
    setViewed(d);
  }
  function closeView() { setViewed(null); }

  function openStatusModal(d) {
    setStatusTarget(d);
    setNewStatus(d.status || 'PENDING');
    setConfirmOpen(true);
  }
  function closeStatusModal() {
    setStatusTarget(null);
    setConfirmOpen(false);
  }

  async function confirmChangeStatus() {
    if (!statusTarget) return;
    try {
      // call PUT /admin/donations/:id/status
      const resp = await api.put(`/admin/donations/${statusTarget._id}/status`, { status: newStatus });
      // update local list optimistically
      setDonations(prev => prev.map(x => x._id === statusTarget._id ? resp.data.donation : x));
      closeStatusModal();
    } catch (err) {
      console.error(err);
      alert(err?.response?.data?.message || 'Failed to update status');
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Donations</h1>
      {error && <div className="text-red-600 mb-4">{error}</div>}
      <div className="bg-white rounded shadow overflow-x-auto">
        <table className="min-w-full divide-y">
          <thead className="bg-slate-50">
            <tr>
              <th className="p-3 text-left text-sm">Donor</th>
              <th className="p-3 text-left text-sm">Campaign</th>
              <th className="p-3 text-left text-sm">Amount</th>
              <th className="p-3 text-left text-sm">Method</th>
              <th className="p-3 text-left text-sm">Status</th>
              <th className="p-3 text-right text-sm">Created</th>
              <th className="p-3 text-right text-sm">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="7" className="p-4">Loading...</td></tr>
            ) : donations.length === 0 ? (
              <tr><td colSpan="7" className="p-4">No donations</td></tr>
            ) : donations.map(d => (
              <tr key={d._id} className="border-t">
                <td className="p-3">{d.isAnonymous ? 'Anonymous' : (d.donorId?.fullName || d.donorId?.email || d.donorId || '—')}</td>
                <td className="p-3">{d.campaignId?.campName || d.campaignId || '—'}</td>
                <td className="p-3">{Number(d.amount).toLocaleString()}</td>
                <td className="p-3">{d.paymentMethod}</td>
                <td className="p-3">{d.status}</td>
                <td className="p-3 text-right">{new Date(d.createdAt).toLocaleString()}</td>
                <td className="p-3 text-right">
                  <div className="flex justify-end gap-2">
                    <button onClick={() => openView(d)} className="px-2 py-1 border rounded">View</button>
                    {/* Allow status change to topadmin always. Localadmin actions are enforced on server — still show UI for convenience */}
                    <button onClick={() => openStatusModal(d)} className="px-2 py-1 bg-slate-800 text-white rounded">Change status</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination page={page} total={total} limit={limit} onChange={load} />

      {/* View modal */}
      {viewed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={closeView} />
          <div className="bg-white rounded-lg shadow-lg z-10 max-w-2xl w-full p-6">
            <h3 className="text-lg font-semibold mb-2">Donation details</h3>
            <div className="grid grid-cols-2 gap-3">
              <div><strong>Donor</strong><div>{viewed.isAnonymous ? 'Anonymous' : (viewed.donorId?.fullName || viewed.donorId?.email || viewed.donorId)}</div></div>
              <div><strong>Campaign</strong><div>{viewed.campaignId?.campName || viewed.campaignId}</div></div>
              <div><strong>Amount</strong><div>{Number(viewed.amount).toLocaleString()}</div></div>
              <div><strong>Method</strong><div>{viewed.paymentMethod}</div></div>
              <div className="col-span-2"><strong>Message</strong><div>{viewed.message || '—'}</div></div>
            </div>
            <div className="mt-4 text-right">
              <button onClick={closeView} className="px-3 py-1 border rounded">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm change status modal */}
      <ConfirmModal
        open={confirmOpen}
        title="Change donation status"
        description={statusTarget ? `Change status of donation ${statusTarget._id} from ${statusTarget.status} to ${newStatus}?` : ''}
        onConfirm={confirmChangeStatus}
        onCancel={closeStatusModal}
        confirmLabel="Change"
        cancelLabel="Cancel"
      />

      {/* Status selection UI (simple) shown when statusTarget present */}
      {statusTarget && (
        <div className="fixed bottom-6 right-6">
          <div className="bg-white p-3 rounded shadow">
            <div className="mb-2 text-sm">Set status for donation</div>
            <select value={newStatus} onChange={e => setNewStatus(e.target.value)} className="p-2 border rounded mb-2">
              {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <div className="flex gap-2 justify-end">
              <button onClick={closeStatusModal} className="px-3 py-1 border rounded">Cancel</button>
              <button onClick={confirmChangeStatus} className="px-3 py-1 bg-slate-800 text-white rounded">Apply</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
