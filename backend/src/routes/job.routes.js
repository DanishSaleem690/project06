const express = require('express');
const jobController = require('../controllers/jobController');
const { authenticate, n8nAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, jobController.getJobs);
router.get('/matches', authenticate, jobController.getMatches);
router.get('/:id', authenticate, jobController.getJob);
router.post('/fetch', authenticate, jobController.fetchJobs);
router.post('/match', authenticate, jobController.triggerMatching);
router.post('/workflow/run', n8nAuth, jobController.runWorkflow);

module.exports = router;
