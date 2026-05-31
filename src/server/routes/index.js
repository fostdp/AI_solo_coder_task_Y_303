const express = require('express');
const router = express.Router();
const { validateProcess, validateSnapshot } = require('../middleware/validator');
const processController = require('../controllers/processController');
const snapshotController = require('../controllers/snapshotController');
const analysisController = require('../controllers/analysisController');

router.post('/processes', validateProcess, processController.createProcess);
router.get('/processes', processController.getProcesses);
router.get('/processes/:id', processController.getProcess);
router.delete('/processes/:id', processController.deleteProcess);
router.put('/processes/:id/final', processController.updateProcessFinal);

router.post('/snapshots', validateSnapshot, snapshotController.createSnapshot);
router.get('/processes/:id/snapshots', snapshotController.getSnapshots);
router.get('/processes/:id/depth-profile', snapshotController.getDepthProfile);

router.get('/ancient-processes', analysisController.getAncientProcesses);
router.get('/analysis/compare', analysisController.compareProcesses);
router.get('/analysis/recommendations', analysisController.getRecommendations);
router.get('/analysis/stats', analysisController.getStats);

module.exports = router;
