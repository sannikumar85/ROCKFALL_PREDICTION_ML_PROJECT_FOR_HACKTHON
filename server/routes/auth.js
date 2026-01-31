const express = require('express');
const {
  register,
  login,
  logout,
  forgotPassword,
  resetPassword,
  verifyEmail,
  refreshToken,
  getMe,
  updateProfile,
  changePassword
} = require('../controllers/authController');
const { auth } = require('../middleware/auth');
const { uploadAvatar, handleUploadError } = require('../middleware/upload');

const router = express.Router();

// Public routes
router.post('/register', register);
router.post('/login', login);
router.post('/forgot-password', forgotPassword);
router.put('/reset-password/:resetToken', resetPassword);
router.put('/verify-email/:verificationToken', verifyEmail);
router.post('/refresh-token', refreshToken);

// Protected routes
router.use(auth); // All routes below require authentication
router.post('/logout', logout);
router.get('/me', getMe);
router.put('/profile', uploadAvatar, handleUploadError, updateProfile);
router.put('/change-password', changePassword);

module.exports = router;