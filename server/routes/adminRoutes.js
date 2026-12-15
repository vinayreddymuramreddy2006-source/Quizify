const express = require('express');
const {
  getAdminDashboard,
  getAllQuizzes,
  getCompetitionsActivity,
  getPlatformStats,
  getUsers,
  updateUserStatus,
} = require('../controllers/adminController');
const {
  authorizeRoles,
  csrfProtection,
  protect,
} = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, authorizeRoles('admin'));

router.get('/dashboard', getAdminDashboard);
router.get('/users', getUsers);
router.patch('/users/:id/status', csrfProtection, updateUserStatus);
router.get('/quizzes', getAllQuizzes);
router.get('/competitions', getCompetitionsActivity);
router.get('/stats', getPlatformStats);

module.exports = router;
