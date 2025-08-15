const express = require('express');
const bcrypt = require('bcrypt');
const { requireAdmin } = require('../middleware/auth');
const Admin = require('../models/admin-model');
const User = require('../models/user-model');

const router = express.Router();
const SALT_ROUNDS = Number(process.env.SALT_ROUNDS || 10);

// helpers
function isTop(req) {
  return req.admin && req.admin.role === 'topadmin';
}

// GET /admin/admins?search=&page=&limit=
router.get('/', requireAdmin, async (req, res) => {
  try {
    if (!isTop(req)) {
      // local admin: only admins in same address
      const admins = await Admin.find({ address: req.admin.address }).select('-password -refreshToken').lean();
      return res.json({ admins });
    }
    // top admin: return all (with simple pagination support)
    const { page = 1, limit = 50, search } = req.query;
    const q = {};
    if (search) q.email = { $regex: search, $options: 'i' };
    const skip = (Number(page) - 1) * Number(limit);
    const admins = await Admin.find(q).select('-password -refreshToken').skip(skip).limit(Number(limit)).lean();
    const total = await Admin.countDocuments(q);
    return res.json({ admins, total, page: Number(page) });
  } catch (err) {
    console.error('GET /admin/admins error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// GET /admin/admins/:id
router.get('/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const admin = await Admin.findById(id).select('-password -refreshToken').lean();
    if (!admin) return res.status(404).json({ message: 'Admin not found' });

    if (!isTop(req) && admin.address !== req.admin.address) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    return res.json({ admin });
  } catch (err) {
    console.error('GET admin by id error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// POST /admin/admins  (create admin) - only topadmin
// body: { email, password, role, address }
router.post('/', requireAdmin, async (req, res) => {
  try {
    if (!isTop(req)) return res.status(403).json({ message: 'Only topadmin can create admins' });

    const { email, password, role = 'localadmin', address = '' } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email and password required' });

    const exists = await Admin.findOne({ email });
    if (exists) return res.status(409).json({ message: 'Email already used' });

    const hashed = await bcrypt.hash(password, SALT_ROUNDS);
    const newAdmin = await Admin.create({ email, password: hashed, role, address });
    const safe = { id: newAdmin._id.toString(), email: newAdmin.email, role: newAdmin.role, address: newAdmin.address };
    return res.status(201).json({ admin: safe });
  } catch (err) {
    console.error('POST /admin/admins error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// PUT /admin/admins/:id - update admin (topadmin or self)
router.put('/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    if (!isTop(req) && req.admin.id !== id) {
      // localadmin cannot update other admins
      return res.status(403).json({ message: 'Forbidden' });
    }

    const updates = {};
    const allowed = ['email', 'role', 'address', 'lockedAccount'];
    for (const k of allowed) if (req.body[k] !== undefined) updates[k] = req.body[k];

    // if password present, hash it
    if (req.body.password) {
      updates.password = await bcrypt.hash(req.body.password, SALT_ROUNDS);
    }

    const updated = await Admin.findByIdAndUpdate(id, updates, { new: true }).select('-password -refreshToken').lean();
    if (!updated) return res.status(404).json({ message: 'Admin not found' });
    return res.json({ admin: updated });
  } catch (err) {
    console.error('PUT admin error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /admin/admins/:id - only topadmin
router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    if (!isTop(req)) return res.status(403).json({ message: 'Only topadmin can delete admins' });
    const { id } = req.params;
    await Admin.findByIdAndDelete(id);
    return res.json({ message: 'Deleted' });
  } catch (err) {
    console.error('DELETE admin error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
