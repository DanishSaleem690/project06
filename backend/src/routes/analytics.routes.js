const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/dashboard', authenticate, authorize('admin'), analyticsController.getDashboard);
router.get('/user', authenticate, analyticsController.getUserAnalytics);

module.exports = router;
