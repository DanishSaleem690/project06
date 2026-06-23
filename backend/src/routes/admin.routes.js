const express = require('express');
const adminController = require('../controllers/adminController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, authorize('admin'));

router.get('/users', adminController.getUsers);
router.get('/resumes', adminController.getAllResumes);
router.get('/jobs', adminController.getAllJobs);
router.get('/notifications', adminController.getAllNotifications);
router.get('/workflows', adminController.getWorkflowLogs);
router.get('/api-usage', adminController.getApiUsage);
router.put('/users/:id/toggle', adminController.toggleUserStatus);

module.exports = router;
