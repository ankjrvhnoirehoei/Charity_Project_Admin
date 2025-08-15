const express = require('express');
const bcrypt = require('bcrypt');
const { requireAdmin } = require('../middleware/auth');
const User = require('../models/user-model');
const Admin = require('../models/admin-model');
const Campaign = require('../models/campaign-model');

const router = express.Router();
const SALT_ROUNDS = Number(process.env.SALT_ROUNDS || 10);
function isTop(req) { return req.admin && req.admin.role === 'topadmin'; }

// GET /admin/users?search=&page=&limit=
router.get('/', requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 50, search } = req.query;
    const q = {};
    if (search) q.$or = [{ fullName: { $regex: search, $options: 'i' } }, { email: { $regex: search, $options: 'i' } }, { username: { $regex: search, $options: 'i' } }];

    // local admin: restrict by address
    if (!isTop(req)) q.address = req.admin.address;

    const skip = (Number(page) - 1) * Number(limit);
    const users = await User.find(q).skip(skip).limit(Number(limit)).select('-password -refreshToken').lean();
    const total = await User.countDocuments(q);
    return res.json({ users, total, page: Number(page) });
  } catch (err) {
    console.error('GET /admin/users error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// GET /admin/users/:id
router.get('/:id', requireAdmin, async (req, res) => {
  try {
    const u = await User.findById(req.params.id).select('-password -refreshToken').lean();
    if (!u) return res.status(404).json({ message: 'User not found' });
    if (!isTop(req) && (u.address || '') !== (req.admin.address || '')) return res.status(403).json({ message: 'Forbidden' });
    return res.json({ user: u });
  } catch (err) {
    console.error('GET user by id error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// PUT /admin/users/:id - update user (topadmin or local admin within same address)
router.put('/:id', requireAdmin, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!isTop(req) && (user.address || '') !== (req.admin.address || '')) return res.status(403).json({ message: 'Forbidden' });

    const allowed = ['fullName', 'email', 'phoneNum', 'address', 'isKYC', 'lockedAccount', 'avatarImg'];
    for (const k of allowed) if (req.body[k] !== undefined) user[k] = req.body[k];

    if (req.body.password) user.password = await bcrypt.hash(req.body.password, SALT_ROUNDS);

    await user.save();
    const safe = user.toObject(); delete safe.password; delete safe.refreshToken;
    return res.json({ user: safe });
  } catch (err) {
    console.error('PUT /admin/users/:id error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// POST /admin/users/:id/reset-password - admin resets user password (top or local if same address)
router.post('/:id/reset-password', requireAdmin, async (req, res) => {
  try {
    const { newPassword } = req.body;
    if (!newPassword) return res.status(400).json({ message: 'newPassword required' });

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!isTop(req) && (user.address || '') !== (req.admin.address || '')) return res.status(403).json({ message: 'Forbidden' });

    user.password = await bcrypt.hash(newPassword, SALT_ROUNDS);
    await user.save();
    return res.json({ message: 'Password reset' });
  } catch (err) {
    console.error('POST /admin/users/:id/reset-password error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
