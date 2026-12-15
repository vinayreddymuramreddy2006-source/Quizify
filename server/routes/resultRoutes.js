const express = require('express');
const {
  getMyResults,
  getResultById,
  getStudentAnalytics,
  getStudentDashboard,
  getStudentHistory,
  startQuizAttempt,
  submitQuizAttempt,
} = require('../controllers/resultController');
const {
  authorizeRoles,
  csrfProtection,
  protect,
} = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/dashboard/student', protect, authorizeRoles('student'), getStudentDashboard);
router.get('/analytics', protect, authorizeRoles('student'), getStudentAnalytics);
router.get('/history', protect, authorizeRoles('student'), getStudentHistory);
router.get('/my', protect, getMyResults);

router.post('/quizzes/:quizId/start', protect, csrfProtection, startQuizAttempt);
router.post('/quizzes/:quizId/submit', protect, csrfProtection, submitQuizAttempt);

router.get('/:id', protect, getResultById);

module.exports = router;
