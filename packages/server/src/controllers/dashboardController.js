const User = require('../models/user-model');
const Admin = require('../models/admin-model');
const Campaign = require('../models/campaign-model');
const Donation = require('../models/donation-model');
const mongoose = require('mongoose');

/** Check if a campaign's host has the same address as adminAddress **/
async function campaignBelongsToAddress(campaign, adminAddress) {
  try {
    if (!campaign || !campaign.hostID) return false;
    if (campaign.hostType === 'user') {
      const hostUser = await User.findById(campaign.hostID).lean();
      if (!hostUser) return false;
      return (hostUser.address || '') === (adminAddress || '');
    } else if (campaign.hostType === 'admin') {
      const hostAdmin = await Admin.findById(campaign.hostID).lean();
      if (!hostAdmin) return false;
      return (hostAdmin.address || '') === (adminAddress || '');
    }
    return false;
  } catch (err) {
    console.error('campaignBelongsToAddress error', err);
    return false;
  }
}

async function getStats(req, res) {
  const isTop = req.admin.role === 'topadmin';
  const myAddress = req.admin.address || '';

  try {
    const usersCount = isTop ? await User.countDocuments() : await User.countDocuments({ address: myAddress });
    const adminsCount = isTop ? await Admin.countDocuments() : await Admin.countDocuments({ address: myAddress });

    const allCampaigns = await Campaign.find().lean();
    let filteredCampaigns = [];

    if (isTop) {
      filteredCampaigns = allCampaigns;
    } else {
      const checks = allCampaigns.map(c => campaignBelongsToAddress(c, myAddress));
      const results = await Promise.all(checks);
      filteredCampaigns = allCampaigns.filter((c, idx) => results[idx]);
    }

    const campaignsCount = filteredCampaigns.length;
    const campaignIds = filteredCampaigns.map(c => mongoose.Types.ObjectId(c._id));

    let totalDonations = 0;
    if (campaignIds.length > 0) {
      const agg = await Donation.aggregate([
        { $match: { campaignId: { $in: campaignIds }, status: 'SUCCESSFUL' } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]);
      totalDonations = agg.length ? agg[0].total : 0;
    }

    // donations by campaign for chart
    const donationsByCampaign = await Donation.aggregate([
      { $match: { campaignId: { $in: campaignIds }, status: 'SUCCESSFUL' } },
      { $group: { _id: '$campaignId', total: { $sum: '$amount' } } },
      { $sort: { total: -1 } },
      { $limit: 5 }
    ]);

    const topCampaigns = [];
    for (const item of donationsByCampaign) {
      const camp = await Campaign.findById(item._id).lean();
      topCampaigns.push({
        campaignId: item._id.toString(),
        campName: camp ? camp.campName : '(unknown)',
        total: item.total
      });
    }

    return res.json({
      usersCount,
      adminsCount,
      campaignsCount,
      totalDonations,
      topCampaigns,
      chart: { donationsByCampaign: topCampaigns }
    });
  } catch (err) {
    console.error('getStats error', err);
    return res.status(500).json({ message: 'Server error' });
  }
}

async function getCampaigns(req, res) {
  const isTop = req.admin.role === 'topadmin';
  const myAddress = req.admin.address || '';

  try {
    const allCampaigns = await Campaign.find().lean();
    let filteredCampaigns = [];

    if (isTop) {
      filteredCampaigns = allCampaigns;
    } else {
      const checks = allCampaigns.map(c => campaignBelongsToAddress(c, myAddress));
      const results = await Promise.all(checks);
      filteredCampaigns = allCampaigns.filter((c, idx) => results[idx]);
    }

    const campaignsWithHost = [];
    for (const c of filteredCampaigns) {
      let host = null;
      if (c.hostType === 'user') host = await User.findById(c.hostID).select('fullName email address').lean();
      if (c.hostType === 'admin') host = await Admin.findById(c.hostID).select('email address role').lean();
      campaignsWithHost.push({ ...c, host });
    }

    return res.json({ campaigns: campaignsWithHost });
  } catch (err) {
    console.error('getCampaigns error', err);
    return res.status(500).json({ message: 'Server error' });
  }
}

async function getUsers(req, res) {
  const isTop = req.admin.role === 'topadmin';
  const myAddress = req.admin.address || '';

  try {
    const users = isTop ? await User.find().lean() : await User.find({ address: myAddress }).lean();
    const simplified = users.map(u => ({
      id: u._id.toString(),
      fullName: u.fullName,
      email: u.email,
      address: u.address,
      joinedCampaigns: u.joinedCampaigns || [],
      credit: u.credit
    }));
    return res.json({ users: simplified });
  } catch (err) {
    console.error('getUsers error', err);
    return res.status(500).json({ message: 'Server error' });
  }
}

async function getAdmins(req, res) {
  const isTop = req.admin.role === 'topadmin';
  const myAddress = req.admin.address || '';

  try {
    const admins = isTop ? await Admin.find().lean() : await Admin.find({ address: myAddress }).lean();
    const simplified = admins.map(a => ({
      id: a._id.toString(),
      email: a.email,
      role: a.role,
      address: a.address
    }));
    return res.json({ admins: simplified });
  } catch (err) {
    console.error('getAdmins error', err);
    return res.status(500).json({ message: 'Server error' });
  }
}

module.exports = {
  getStats,
  getCampaigns,
  getUsers,
  getAdmins
};
