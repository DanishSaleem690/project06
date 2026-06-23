const express = require('express');
const authRoutes = require('./auth.routes');
const resumeRoutes = require('./resume.routes');
const jobRoutes = require('./job.routes');
const notificationRoutes = require('./notification.routes');
const preferenceRoutes = require('./preference.routes');
const adminRoutes = require('./admin.routes');
const analyticsRoutes = require('./analytics.routes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/resumes', resumeRoutes);
router.use('/jobs', jobRoutes);
router.use('/notifications', notificationRoutes);
router.use('/preferences', preferenceRoutes);
router.use('/admin', adminRoutes);
router.use('/analytics', analyticsRoutes);

module.exports = router;
