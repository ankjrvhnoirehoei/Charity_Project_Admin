const express = require('express');
const { requireAdmin } = require('../middleware/auth');
const Campaign = require('../models/campaign-model');
const User = require('../models/user-model');
const Admin = require('../models/admin-model');

const router = express.Router();
function isTop(req) { return req.admin && req.admin.role === 'topadmin'; }

// Helper to check host address for localadmin
async function hostMatchesAddress(hostType, hostID, address) {
  if (!hostType || !hostID) return false;
  if (hostType === 'user') {
    const user = await User.findById(hostID).lean();
    return user && ((user.address || '') === (address || ''));
  } else if (hostType === 'admin') {
    const admin = await Admin.findById(hostID).lean();
    return admin && ((admin.address || '') === (address || ''));
  }
  return false;
}

// GET /admin/campaigns?status=&page=&limit=&search=
router.get('/', requireAdmin, async (req, res) => {
  try {
    const { status, page = 1, limit = 50, search } = req.query;
    const all = await Campaign.find().lean();
    // Filter by top vs localadmin
    let filtered = all;
    if (!isTop(req)) {
      const checks = await Promise.all(all.map(c => hostMatchesAddress(c.hostType, c.hostID, req.admin.address)));
      filtered = all.filter((c, i) => checks[i]);
    }
    // local search
    let filtered2 = filtered;
    if (status) filtered2 = filtered2.filter(c => c.status === status);
    if (search) filtered2 = filtered2.filter(c => (c.campName && c.campName.toLowerCase().includes(search.toLowerCase())) || (c.campDescription && c.campDescription.toLowerCase().includes(search.toLowerCase())));
    const start = (Number(page) - 1) * Number(limit);
    const pageItems = filtered2.slice(start, start + Number(limit));
    return res.json({ campaigns: pageItems, total: filtered2.length, page: Number(page) });
  } catch (err) {
    console.error('GET /admin/campaigns', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// GET /admin/campaigns/:id
router.get('/:id', requireAdmin, async (req, res) => {
  try {
    const c = await Campaign.findById(req.params.id).lean();
    if (!c) return res.status(404).json({ message: 'Campaign not found' });
    if (!isTop(req)) {
      const ok = await hostMatchesAddress(c.hostType, c.hostID, req.admin.address);
      if (!ok) return res.status(403).json({ message: 'Forbidden' });
    }
    // attach host info
    let host = null;
    if (c.hostType === 'user') host = await User.findById(c.hostID).select('fullName email address').lean();
    if (c.hostType === 'admin') host = await Admin.findById(c.hostID).select('email address role').lean();
    return res.json({ campaign: { ...c, host } });
  } catch (err) {
    console.error('GET campaign by id', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// POST /admin/campaigns  (create campaign)
// body: hostID (string), hostType ('user'|'admin'), totalGoal, campTypeID, campName, campDescription, dateEnd
router.post('/', requireAdmin, async (req, res) => {
  try {
    const { hostID, hostType, totalGoal, campTypeID, campName, campDescription, dateEnd } = req.body;
    if (!hostID || !hostType || !totalGoal || !campTypeID || !campName || !campDescription) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    // localadmin can only create campaigns for hosts in same address
    if (!isTop(req)) {
      const ok = await hostMatchesAddress(hostType, hostID, req.admin.address);
      if (!ok) return res.status(403).json({ message: 'Forbidden: cannot create campaign for host outside your address' });
    }

    const camp = await Campaign.create({
      hostID,
      hostType,
      totalGoal,
      campTypeID,
      campName,
      campDescription,
      dateEnd: dateEnd ? new Date(dateEnd) : undefined
    });
    return res.status(201).json({ campaign: camp });
  } catch (err) {
    console.error('POST /admin/campaigns error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// PUT /admin/campaigns/:id (update)
router.put('/:id', requireAdmin, async (req, res) => {
  try {
    const c = await Campaign.findById(req.params.id);
    if (!c) return res.status(404).json({ message: 'Campaign not found' });

    if (!isTop(req)) {
      const ok = await hostMatchesAddress(c.hostType, c.hostID, req.admin.address);
      if (!ok) return res.status(403).json({ message: 'Forbidden' });
    }

    const upFields = ['status', 'totalGoal', 'dateEnd', 'campTypeID', 'campName', 'campDescription', 'currentFund'];
    for (const f of upFields) if (req.body[f] !== undefined) c[f] = req.body[f];
    // volunteers and media updates - keep simple
    if (req.body.volunteers) c.volunteers = req.body.volunteers;
    if (req.body.media) c.media = req.body.media;

    await c.save();
    return res.json({ campaign: c });
  } catch (err) {
    console.error('PUT /admin/campaigns/:id', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /admin/campaigns/:id
router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const c = await Campaign.findById(req.params.id);
    if (!c) return res.status(404).json({ message: 'Campaign not found' });
    if (!isTop(req)) {
      const ok = await hostMatchesAddress(c.hostType, c.hostID, req.admin.address);
      if (!ok) return res.status(403).json({ message: 'Forbidden' });
    }
    await Campaign.findByIdAndDelete(req.params.id);
    return res.json({ message: 'Deleted' });
  } catch (err) {
    console.error('DELETE /admin/campaigns/:id', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
