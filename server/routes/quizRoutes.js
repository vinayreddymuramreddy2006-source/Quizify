const express = require('express');
const {
  addQuestion,
  createQuiz,
  deleteQuestion,
  deleteQuiz,
  getHostDashboard,
  getQuizById,
  getQuizParticipants,
  getQuizzes,
  updateQuestion,
  updateQuiz,
} = require('../controllers/quizController');
const {
  authorizeRoles,
  csrfProtection,
  protect,
} = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/dashboard/host', protect, authorizeRoles('host'), getHostDashboard);

router
  .route('/')
  .get(protect, getQuizzes)
  .post(protect, authorizeRoles('host', 'admin'), csrfProtection, createQuiz);

router
  .route('/:id')
  .get(protect, getQuizById)
  .put(protect, authorizeRoles('host', 'admin'), csrfProtection, updateQuiz)
  .delete(protect, authorizeRoles('host', 'admin'), csrfProtection, deleteQuiz);

router.get(
  '/:id/participants',
  protect,
  authorizeRoles('host', 'admin'),
  getQuizParticipants
);

router.post(
  '/:id/questions',
  protect,
  authorizeRoles('host', 'admin'),
  csrfProtection,
  addQuestion
);

router
  .route('/:id/questions/:questionId')
  .put(protect, authorizeRoles('host', 'admin'), csrfProtection, updateQuestion)
  .delete(protect, authorizeRoles('host', 'admin'), csrfProtection, deleteQuestion);

module.exports = router;
