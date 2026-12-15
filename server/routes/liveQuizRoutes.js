const express = require('express');
const {
  createCompetition,
  getCompetitionById,
  getCompetitionLeaderboard,
  getCompetitions,
  validatePin,
} = require('../controllers/liveQuizController');
const {
  authorizeRoles,
  csrfProtection,
  protect,
} = require('../middleware/authMiddleware');

const router = express.Router();

router
  .route('/')
  .get(protect, getCompetitions)
  .post(protect, authorizeRoles('host', 'admin'), csrfProtection, createCompetition);

router.post('/validate-pin', protect, csrfProtection, validatePin);

router.get('/:id/leaderboard', protect, getCompetitionLeaderboard);
router.get('/:id', protect, getCompetitionById);

module.exports = router;
