const express = require('express');
const { requireAdmin } = require('../middleware/auth');
const Donation = require('../models/donation-model');
const Campaign = require('../models/campaign-model');
const mongoose = require('mongoose');

const router = express.Router();
function isTop(req) { return req.admin && req.admin.role === 'topadmin'; }

// Helper: filter donations by admin address (only include donations for campaigns whose host matches address)
async function filterDonationsByAddress(donations, address) {
  // We will load campaigns once
  const campIds = [...new Set(donations.map(d => d.campaignId.toString()))];
  const camps = await Campaign.find({ _id: { $in: campIds } }).lean();
  const campMap = camps.reduce((acc, c) => { acc[c._id.toString()] = c; return acc; }, {});
  return donations.filter(d => {
    const c = campMap[d.campaignId.toString()];
    if (!c) return false;
    // if hostType==user/admin we need to resolve host address; but for simplicity assume campaign has hostID and we will allow top only
    // To keep this efficient in demo, only allow topadmin full access; localadmin will see donations for campaigns whose host's address matches (we'll fetch host record)
    return c; // placeholder - actual check below in code using host resolution
  });
}

// GET /admin/donations?campaignId=&status=&page=&limit=&from=&to=
router.get('/', requireAdmin, async (req, res) => {
  try {
    const { campaignId, status, page = 1, limit = 50, from, to } = req.query;
    const q = {};
    if (campaignId) {
      if (!mongoose.Types.ObjectId.isValid(campaignId)) return res.status(400).json({ message: 'Bad campaignId' });
      q.campaignId = mongoose.Types.ObjectId(campaignId);
    }
    if (status) q.status = status;
    if (from || to) q.createdAt = {};
    if (from) q.createdAt.$gte = new Date(from);
    if (to) q.createdAt.$lte = new Date(to);

    let donations = await Donation.find(q).sort({ createdAt: -1 }).lean();

    // If local admin, filter donations by comparing campaign host address
    if (!isTop(req)) {
      // load campaigns involved
      const campaignIds = [...new Set(donations.map(d => d.campaignId.toString()))];
      const campaigns = await Campaign.find({ _id: { $in: campaignIds } }).lean();
      // For each campaign, check host's address (we'll fetch users/admins)
      const User = require('../models/user-model');
      const Admin = require('../models/admin-model');

      const campaignOk = {};
      for (const c of campaigns) {
        let hostAddress = '';
        if (c.hostType === 'user') {
          const u = await User.findById(c.hostID).lean();
          hostAddress = u ? u.address || '' : '';
        } else if (c.hostType === 'admin') {
          const a = await Admin.findById(c.hostID).lean();
          hostAddress = a ? a.address || '' : '';
        }
        campaignOk[c._id.toString()] = (hostAddress === (req.admin.address || ''));
      }
      donations = donations.filter(d => campaignOk[d.campaignId.toString()]);
    }

    const start = (Number(page) - 1) * Number(limit);
    const pageItems = donations.slice(start, start + Number(limit));
    return res.json({ donations: pageItems, total: donations.length, page: Number(page) });
  } catch (err) {
    console.error('GET /admin/donations', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// GET /admin/donations/:id
router.get('/:id', requireAdmin, async (req, res) => {
  try {
    const d = await Donation.findById(req.params.id).lean();
    if (!d) return res.status(404).json({ message: 'Donation not found' });

    // If local admin, ensure campaign host matches address
    if (!isTop(req)) {
      const c = await Campaign.findById(d.campaignId).lean();
      if (!c) return res.status(403).json({ message: 'Forbidden' });

      let hostAddress = '';
      if (c.hostType === 'user') {
        const User = require('../models/user-model');
        const u = await User.findById(c.hostID).lean();
        hostAddress = u ? u.address || '' : '';
      } else {
        const Admin = require('../models/admin-model');
        const a = await Admin.findById(c.hostID).lean();
        hostAddress = a ? a.address || '' : '';
      }
      if (hostAddress !== (req.admin.address || '')) return res.status(403).json({ message: 'Forbidden' });
    }

    return res.json({ donation: d });
  } catch (err) {
    console.error('GET donation by id', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// PUT /admin/donations/:id/status  - update status (e.g., mark REFUNDED, SUCCESSFUL)
router.put('/:id/status', requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    if (!status) return res.status(400).json({ message: 'status required' });
    const allowed = ['PENDING', 'SUCCESSFUL', 'FAILED', 'REFUNDED'];
    if (!allowed.includes(status)) return res.status(400).json({ message: 'Invalid status' });

    const donation = await Donation.findById(req.params.id);
    if (!donation) return res.status(404).json({ message: 'Donation not found' });

    // local admin permission check (same as above)
    if (!isTop(req)) {
      const c = await Campaign.findById(donation.campaignId).lean();
      if (!c) return res.status(403).json({ message: 'Forbidden' });
      let hostAddress = '';
      if (c.hostType === 'user') {
        const User = require('../models/user-model');
        const u = await User.findById(c.hostID).lean();
        hostAddress = u ? u.address || '' : '';
      } else {
        const Admin = require('../models/admin-model');
        const a = await Admin.findById(c.hostID).lean();
        hostAddress = a ? a.address || '' : '';
      }
      if (hostAddress !== (req.admin.address || '')) return res.status(403).json({ message: 'Forbidden' });
    }

    donation.status = status;
    await donation.save();

    // optionally update campaign currentFund if marking SUCCESSFUL / REFUNDED
    if (status === 'SUCCESSFUL') {
      await Campaign.findByIdAndUpdate(donation.campaignId, { $inc: { currentFund: donation.amount } });
    } else if (status === 'REFUNDED') {
      await Campaign.findByIdAndUpdate(donation.campaignId, { $inc: { currentFund: -donation.amount } });
    }

    return res.json({ donation });
  } catch (err) {
    console.error('PUT /admin/donations/:id/status', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
