const express = require('express');
const { requireAdmin } = require('../middleware/auth');
const dashboardController = require('../controllers/dashboardController');

const router = express.Router();

// All routes require admin auth
router.use(requireAdmin);

router.get('/stats', dashboardController.getStats);
router.get('/campaigns', dashboardController.getCampaigns);
router.get('/users', dashboardController.getUsers);
router.get('/admins', dashboardController.getAdmins);

module.exports = router;
