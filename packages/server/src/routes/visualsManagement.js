const express = require('express');
const { requireAdmin } = require('../middleware/auth');
const Visual = require('../models/visual-model');
const Campaign = require('../models/campaign-model');
const User = require('../models/user-model');
const Admin = require('../models/admin-model');

const cloudinary = require('../lib/cloudinary');
const multer = require('multer');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });
function isTop(req) { return req.admin && req.admin.role === 'topadmin'; }

// GET /admin/visuals?usage=&page=&limit=
router.get('/', requireAdmin, async (req, res) => {
  try {
    const { usage, page = 1, limit = 50 } = req.query;
    const q = {};
    if (usage) q.usage = usage;

    // local admin: list visuals that belong to resources in same address (campaigns, users, admins)
    if (!isTop(req)) {
      // Easiest approach for demo: fetch visuals and filter by resolving usedBy depending on usage
      const all = await Visual.find(q).lean();
      const filtered = [];
      for (const v of all) {
        if (v.usage === 'campaign') {
          const camp = await Campaign.findById(v.usedBy).lean();
          if (!camp) continue;
          // check campaign host
          let hostAddress = '';
          if (camp.hostType === 'user') {
            const u = await User.findById(camp.hostID).lean();
            hostAddress = u ? u.address || '' : '';
          } else {
            const a = await Admin.findById(camp.hostID).lean();
            hostAddress = a ? a.address || '' : '';
          }
          if (hostAddress === (req.admin.address || '')) filtered.push(v);
        } else if (v.usage === 'user') {
          const u = await User.findById(v.usedBy).lean();
          if (u && (u.address || '') === (req.admin.address || '')) filtered.push(v);
        } else if (v.usage === 'admin') {
          const a = await Admin.findById(v.usedBy).lean();
          if (a && (a.address || '') === (req.admin.address || '')) filtered.push(v);
        }
      }
      const start = (Number(page) - 1) * Number(limit);
      return res.json({ visuals: filtered.slice(start, start + Number(limit)), total: filtered.length, page: Number(page) });
    }

    // topadmin: simple pagination
    const start = (Number(page) - 1) * Number(limit);
    const visuals = await Visual.find(q).skip(start).limit(Number(limit)).lean();
    const total = await Visual.countDocuments(q);
    return res.json({ visuals, total, page: Number(page) });
  } catch (err) {
    console.error('GET /admin/visuals', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// POST /admin/visuals  (create visual record) - body: visualID, link, mediaType(image|video), usedBy (ObjectId), usage(user|admin|campaign)
router.post('/', requireAdmin, async (req, res) => {
  try {
    const { visualID, link, mediaType, usedBy, usage } = req.body;
    if (!visualID || !link || !mediaType || !usedBy || !usage) return res.status(400).json({ message: 'Missing fields' });
    // local admin: ensure usedBy belongs to same address if applicable
    if (!isTop(req)) {
      let ok = false;
      if (usage === 'user') {
        const u = await User.findById(usedBy).lean();
        ok = u && ((u.address || '') === (req.admin.address || ''));
      } else if (usage === 'admin') {
        const a = await Admin.findById(usedBy).lean();
        ok = a && ((a.address || '') === (req.admin.address || ''));
      } else if (usage === 'campaign') {
        const c = await Campaign.findById(usedBy).lean();
        if (c) {
          let hostAddress = '';
          if (c.hostType === 'user') {
            const u = await User.findById(c.hostID).lean();
            hostAddress = u ? u.address || '' : '';
          } else {
            const a = await Admin.findById(c.hostID).lean();
            hostAddress = a ? a.address || '' : '';
          }
          ok = hostAddress === (req.admin.address || '');
        }
      }
      if (!ok) return res.status(403).json({ message: 'Forbidden' });
    }

    const existing = await Visual.findOne({ visualID });
    if (existing) return res.status(409).json({ message: 'visualID already exists' });

    const v = await Visual.create({ visualID, link, mediaType, usedBy, usage });
    return res.status(201).json({ visual: v });
  } catch (err) {
    console.error('POST /admin/visuals', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

/**
 * POST /admin/visuals/upload
 * Form-data fields:
 *  - file: file to upload (image or video)
 *  - campaignId: id of campaign (required)
 *  - visualID (optional): a friendly ID, if omitted server will create one
 *
 * Permission:
 *  - allowed if req.admin is topadmin
 *  - or if campaign.hostType === 'admin' && campaign.hostID === req.admin.id
 */
router.post('/upload', requireAdmin, upload.single('file'), async (req, res) => {
  try {
    const file = req.file;
    const { campaignId } = req.body;
    if (!file) return res.status(400).json({ message: 'No file uploaded' });
    if (!campaignId) return res.status(400).json({ message: 'campaignId required' });

    // Validate campaign
    const campaign = await Campaign.findById(campaignId).lean();
    if (!campaign) return res.status(404).json({ message: 'Campaign not found' });

    // Only allow campaigns hosted by admins (as you requested)
    if (campaign.hostType !== 'admin') {
      return res.status(403).json({ message: 'Uploads only allowed for campaigns hosted by admins' });
    }

    // Permission: either topadmin OR the admin who is the host
    if (!isTop(req) && (campaign.hostID.toString() !== req.admin.id)) {
      return res.status(403).json({ message: 'Forbidden: you are not the host of this campaign' });
    }

    // Upload to Cloudinary using upload_stream
    const resourceType = file.mimetype.startsWith('video/') ? 'video' : 'image';
    const folder = `campaigns/${campaignId}`; // group by campaign
    const publicIdBase = `campaign_${campaignId}_${Date.now()}`; // will be used as public_id

    const streamUpload = (buffer) => {
      return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream({
          folder,
          resource_type: 'auto', // auto chooses image/video
          public_id: publicIdBase,
          overwrite: false
        }, (error, result) => {
          if (error) return reject(error);
          resolve(result);
        });

        stream.end(buffer);
      });
    };

    const result = await streamUpload(file.buffer);

    // Choose mediaType for your Visual schema
    const mediaType = resourceType === 'video' || (result.resource_type === 'video') ? 'video' : 'image';
    const visualID = req.body.visualID || `VIS-${Date.now().toString().slice(-8)}`;

    // Create Visual record
    const visual = await Visual.create({
      visualID,
      link: result.secure_url,      // fallback to secure_url
      secureUrl: result.secure_url,
      cloudinaryPublicId: result.public_id,
      mediaType,
      usedBy: campaign._id,
      usage: 'campaign'
    });

    return res.status(201).json({ visual });
  } catch (err) {
    console.error('Upload error', err);
    return res.status(500).json({ message: 'Upload failed', error: err.message || err.toString() });
  }
});

// DELETE /admin/visuals/:id
router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const v = await Visual.findById(req.params.id).lean();
    if (!v) return res.status(404).json({ message: 'Visual not found' });

    // Permission check: if it's linked to a campaign, ensure admin is host or topadmin
    if (v.usage === 'campaign' && v.usedBy) {
      const camp = await Campaign.findById(v.usedBy).lean();
      if (!camp) return res.status(400).json({ message: 'Related campaign not found' });
      if (camp.hostType === 'admin' && !isTop(req) && (camp.hostID.toString() !== req.admin.id)) {
        return res.status(403).json({ message: 'Forbidden' });
      }
      // if campaign hosted by user, only topadmin can delete (or you can allow local admin if host address matches - but we keep it strict)
      if (camp.hostType === 'user' && !isTop(req)) {
        return res.status(403).json({ message: 'Only topadmin can delete visuals for user-hosted campaigns' });
      }
    } else {
      // For visuals usedBy user/admin: allow topadmin; local admin allowed only if usedBy entity is same address
      if (v.usage === 'user') {
        const u = await User.findById(v.usedBy).lean();
        if (!u) return res.status(400).json({ message: 'Related user not found' });
        if (!isTop(req) && ((u.address || '') !== (req.admin.address || ''))) return res.status(403).json({ message: 'Forbidden' });
      }
      if (v.usage === 'admin') {
        const a = await Admin.findById(v.usedBy).lean();
        if (!a) return res.status(400).json({ message: 'Related admin not found' });
        if (!isTop(req) && ((a.address || '') !== (req.admin.address || ''))) return res.status(403).json({ message: 'Forbidden' });
      }
    }

    // Delete from Cloudinary if public_id present
    if (v.cloudinaryPublicId) {
      try {
        // use resource_type auto to destroy both image/video if applicable
        await cloudinary.uploader.destroy(v.cloudinaryPublicId, { invalidate: true, resource_type: 'auto' });
      } catch (err) {
        console.warn('Cloudinary delete warning:', err);
        // continue to delete DB record even if Cloudinary deletion failed
      }
    }

    await Visual.findByIdAndDelete(req.params.id);
    return res.json({ message: 'Deleted' });
  } catch (err) {
    console.error('DELETE /admin/visuals/:id', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
