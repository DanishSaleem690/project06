const express = require('express');
const preferenceController = require('../controllers/preferenceController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get('/', preferenceController.getPreferences);
router.put('/', preferenceController.updatePreferences);

module.exports = router;
