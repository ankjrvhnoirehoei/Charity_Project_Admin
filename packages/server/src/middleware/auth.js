const jwt = require('jsonwebtoken');
const Admin = require('../models/admin-model');

const JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || process.env.SECRET_KEY || 'access-secret';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || process.env.SECRET_KEY || 'refresh-secret';

// Middleware that accepts either:
// - a valid access token in Authorization: Bearer <accessToken>
// - OR a refresh token in Authorization: Bearer <refreshToken>
async function requireAdmin(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const refreshHeader = req.headers['x-refresh-token'];

  const bearer = authHeader.split(' ')[1] || refreshHeader || null;
  if (!bearer) return res.status(401).json({ message: 'Missing token' });

  // Try verifying as access token first
  try {
    const payload = jwt.verify(bearer, JWT_ACCESS_SECRET);
    // payload should contain id and role
    const admin = await Admin.findById(payload.id).lean();
    if (!admin) return res.status(401).json({ message: 'Admin not found' });

    req.admin = {
      id: admin._id.toString(),
      role: admin.role,
      address: admin.address || ''
    };
    return next();
  } catch (err) {
    // Not a valid access token. Try matching as refresh token directly in DB.
  }

  // Try matching refresh token in DB 
  try {
    const found = await Admin.findOne({ refreshToken: bearer }).lean();
    if (!found) return res.status(401).json({ message: 'Invalid or expired token' });

    req.admin = {
      id: found._id.toString(),
      role: found.role,
      address: found.address || ''
    };
    return next();
  } catch (err) {
    console.error('Auth middleware error', err);
    return res.status(500).json({ message: 'Server error' });
  }
}

module.exports = { requireAdmin, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET };
