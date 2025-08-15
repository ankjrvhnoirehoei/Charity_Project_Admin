import React, { useEffect, useState } from 'react';
import api from '../api/client';
import Pagination from '../components/Pagination';
import ConfirmModal from '../components/ConfirmModal';
import useAdmin from '../hooks/useAdmin';

export default function Visuals() {
  const { admin, isTop, address } = useAdmin();
  const [visuals, setVisuals] = useState([]);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  // view modal
  const [viewed, setViewed] = useState(null);
  // delete confirm
  const [toDelete, setToDelete] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [error, setError] = useState('');

  async function load(p = 1) {
    setLoading(true);
    setError('');
    try {
      const resp = await api.get('/admin/visuals', { params: { page: p, limit } });
      setVisuals(resp.data.visuals || []);
      setTotal(resp.data.total || 0);
      setPage(p);
    } catch (err) {
      console.error(err);
      setError(err?.response?.data?.message || 'Failed to load visuals');
      setVisuals([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(1);
    // eslint-disable-next-line
  }, []);

  function openView(v) { setViewed(v); }
  function closeView() { setViewed(null); }

  function askDelete(v) { setToDelete(v); }
  function cancelDelete() { setToDelete(null); }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleteLoading(true);
    try {
      await api.delete(`/admin/visuals/${toDelete._id}`);
      // remove from list
      setVisuals(prev => prev.filter(x => x._id !== toDelete._id));
      setToDelete(null);
    } catch (err) {
      console.error(err);
      alert(err?.response?.data?.message || 'Delete failed');
    } finally {
      setDeleteLoading(false);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Visuals</h1>
      {error && <div className="text-red-600 mb-4">{error}</div>}

      <div className="bg-white rounded shadow overflow-x-auto">
        <table className="min-w-full divide-y">
          <thead className="bg-slate-50">
            <tr>
              <th className="p-3 text-left text-sm">Preview</th>
              <th className="p-3 text-left text-sm">Type</th>
              <th className="p-3 text-left text-sm">Usage</th>
              <th className="p-3 text-left text-sm">Used By</th>
              <th className="p-3 text-right text-sm">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="5" className="p-4">Loading...</td></tr>
            ) : visuals.length === 0 ? (
              <tr><td colSpan="5" className="p-4">No visuals</td></tr>
            ) : visuals.map(v => (
              <tr key={v._id} className="border-t">
                <td className="p-3">
                  {v.mediaType === 'image' ? (
                    <img src={v.secureUrl || v.link} alt={v.visualID} className="h-16 w-24 object-cover rounded" onClick={() => openView(v)} />
                  ) : (
                    <div className="h-16 w-24 bg-slate-100 flex items-center justify-center rounded cursor-pointer" onClick={() => openView(v)}>
                      <span className="text-sm">Video</span>
                    </div>
                  )}
                </td>
                <td className="p-3">{v.mediaType}</td>
                <td className="p-3">{v.usage}</td>
                <td className="p-3">{v.usedBy || '—'}</td>
                <td className="p-3 text-right">
                  <div className="flex justify-end gap-2">
                    <button onClick={() => openView(v)} className="px-2 py-1 border rounded">View</button>
                    <button onClick={() => askDelete(v)} className="px-2 py-1 bg-red-600 text-white rounded">Delete</button>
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
          <div className="bg-white rounded-lg shadow-lg z-10 max-w-3xl w-full p-6">
            <div className="flex justify-between items-start">
              <h3 className="text-lg font-semibold mb-2">{viewed.visualID}</h3>
              <button onClick={closeView} className="px-2 py-1 border rounded">Close</button>
            </div>
            <div>
              {viewed.mediaType === 'image' ? (
                <img src={viewed.secureUrl || viewed.link} alt={viewed.visualID} className="w-full object-contain rounded" />
              ) : (
                <video src={viewed.secureUrl || viewed.link} controls className="w-full rounded" />
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={!!toDelete}
        title="Delete visual"
        description={toDelete ? `Delete visual ${toDelete.visualID || toDelete._id}? This will remove the file from Cloudinary if uploaded.` : ''}
        onConfirm={confirmDelete}
        onCancel={cancelDelete}
        confirmLabel={deleteLoading ? 'Deleting...' : 'Delete'}
      />
    </div>
  );
}
