import express from 'express'
import mongoose from 'mongoose'
import { createPassword, getPasswords, deletePassword, updatePassword, registerUser, loginUser, verifyEmail, requestPinChange, changePin, checkPinStatus, requestPinChangePublic, verifyOtp, requestChangeEmail, checkEmailStatus, changeUsername, sendVerificationEmail, verifyPinChange, forgotPinRequest, verifyRecoveryCode, verifyEmailChange, resendEmailVerification, verifyOtpAuth, refreshTokenHandler, resendLoginOtp  } from '../api_functions';
import { authMiddleware } from '../../middlewares/middleware';
import { authLimiter, registerLimiter, otpLimiter, generalLimiter } from '../../middlewares/rateLimiter';

const router = express.Router();

router.get('/health', (_req, res) => {
  const dbState = mongoose.connection.readyState;
  const dbStatus = ['disconnected', 'connected', 'connecting', 'disconnecting'][dbState] || 'unknown';
  res.json({ status: dbState === 1 ? 'ok' : 'degraded', database: dbStatus, timestamp: new Date().toISOString() });
});


router.post('/createPassword', generalLimiter, authMiddleware, createPassword);
router.get('/getPasswords', generalLimiter, authMiddleware, getPasswords);
router.delete('/passwords/:id', generalLimiter, authMiddleware, deletePassword);
router.put('/passwords/:id', generalLimiter, authMiddleware, updatePassword);
router.post('/request-pin-change', authLimiter, authMiddleware, requestPinChange);
router.get('/checkPinStatus', authMiddleware, checkPinStatus)
router.patch('/change-pin', authMiddleware, changePin);
router.post('/request-email-change', authMiddleware, requestChangeEmail);
router.get('/check-email-status', authMiddleware, checkEmailStatus);
router.post('/resend-email-verification', authMiddleware, resendEmailVerification);
router.patch('/change-username', authMiddleware, changeUsername);
router.post('/verify-otpAuth', otpLimiter, authMiddleware, verifyOtpAuth);


router.post('/send-verification-email', generalLimiter, sendVerificationEmail)
router.patch('/change-pin-public', otpLimiter, forgotPinRequest);
router.post('/request-pin-forgotten', authLimiter, requestPinChangePublic);
router.get('/verify-pin-change/:token', verifyPinChange);
router.post('/verify-recovery-code', otpLimiter, verifyRecoveryCode);
router.post('/verify-email/:token', verifyEmail);
router.get('/verify-email/:token', verifyEmail)
router.post('/register', registerLimiter, registerUser);
router.post('/login', authLimiter, loginUser);
router.post('/resend-login-otp', otpLimiter, resendLoginOtp);
router.post("/verify-otp", otpLimiter, verifyOtp);
router.get('/verify-email-change/:token', verifyEmailChange);
router.post('/refresh-token', generalLimiter, refreshTokenHandler);

export default router;
