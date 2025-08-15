const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const Admin = require('../models/admin-model');
const { JWT_ACCESS_SECRET, JWT_REFRESH_SECRET } = require('../middleware/auth');

const router = express.Router();

// helper to create tokens
function createAccessToken(admin) {
  const payload = { id: admin._id.toString(), role: admin.role };
  const expiresIn = process.env.ACCESS_TOKEN_LIFE || '8h';
  return jwt.sign(payload, JWT_ACCESS_SECRET, { expiresIn });
}

function createRefreshToken(admin) {
  const payload = { id: admin._id.toString(), role: admin.role };
  const expiresIn = process.env.REFRESH_TOKEN_LIFE || '30d';
  return jwt.sign(payload, JWT_REFRESH_SECRET, { expiresIn });
}

/**
 * Login: POST /admin/auth/login
 * body: { email, password }
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email and password required' });

    const admin = await Admin.findOne({ email });
    if (!admin) return res.status(401).json({ message: 'Invalid credentials' });

    const match = await bcrypt.compare(password, admin.password);
    if (!match) return res.status(401).json({ message: 'Invalid credentials' });

    const accessToken = createAccessToken(admin);
    const refreshToken = createRefreshToken(admin);

    // Save refreshToken to DB (rotate)
    admin.refreshToken = refreshToken;
    await admin.save();

    const safeAdmin = {
      id: admin._id.toString(),
      email: admin.email,
      role: admin.role,
      address: admin.address || ''
    };

    return res.json({ accessToken, refreshToken, admin: safeAdmin });
  } catch (err) {
    console.error('Login error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

/**
 * POST /admin/auth/refresh
 * body: { refreshToken } or send via Authorization or x-refresh-token
 * - validate refresh token exists and matches DB -> issue new access token
 * - rotate refresh token (issue new refresh token and update DB)
 */
router.post('/refresh', async (req, res) => {
  try {
    const provided = req.body.refreshToken || req.headers.authorization?.split(' ')[1] || req.headers['x-refresh-token'];
    if (!provided) return res.status(400).json({ message: 'No refresh token provided' });

    // Verify signature, but we also enforce match to DB
    let payload;
    try {
      payload = jwt.verify(provided, JWT_REFRESH_SECRET);
    } catch (err) {
      return res.status(401).json({ message: 'Invalid refresh token' });
    }

    // Find admin with this refreshToken
    const admin = await Admin.findOne({ _id: payload.id, refreshToken: provided });
    if (!admin) return res.status(401).json({ message: 'Refresh token not found (logout?)' });

    // Issue new tokens (rotate refresh token)
    const newAccess = createAccessToken(admin);
    const newRefresh = createRefreshToken(admin);

    admin.refreshToken = newRefresh;
    await admin.save();

    return res.json({ accessToken: newAccess, refreshToken: newRefresh });
  } catch (err) {
    console.error('Refresh error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

/**
 * POST /admin/auth/logout
 * body: { } - expects Authorization refresh token or in body. Clears refreshToken in DB.
 */
router.post('/logout', async (req, res) => {
  try {
    const provided = req.body.refreshToken || req.headers.authorization?.split(' ')[1] || req.headers['x-refresh-token'];
    if (!provided) return res.status(400).json({ message: 'No token provided' });

    // Find and clear
    const admin = await Admin.findOne({ refreshToken: provided });
    if (!admin) return res.status(200).json({ message: 'Already logged out' });

    admin.refreshToken = '';
    await admin.save();
    return res.json({ message: 'Logged out' });
  } catch (err) {
    console.error('Logout error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
