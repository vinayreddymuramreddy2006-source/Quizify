const express = require('express');
const {
  getCsrfToken,
  getMe,
  login,
  logout,
  register,
  updateProfile,
} = require('../controllers/authController');
const { csrfProtection, protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/csrf-token', getCsrfToken);
router.post('/register', csrfProtection, register);
router.post('/login', csrfProtection, login);
router.post('/logout', csrfProtection, logout);
router.get('/me', protect, getMe);
router.put('/profile', protect, csrfProtection, updateProfile);

module.exports = router;
