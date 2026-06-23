const express = require('express');
const resumeController = require('../controllers/resumeController');
const upload = require('../middleware/upload');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.post('/upload', upload.single('resume'), resumeController.uploadResume);
router.get('/', resumeController.getResumes);
router.get('/:id', resumeController.getResume);
router.put('/:id/primary', resumeController.setPrimary);
router.post('/:id/reanalyze', resumeController.reanalyze);
router.delete('/:id', resumeController.deleteResume);

module.exports = router;
