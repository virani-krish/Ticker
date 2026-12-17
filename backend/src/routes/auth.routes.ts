import { Router } from 'express';
import {
  getMe,
  login,
  loginSchema,
  logout,
  register,
  registerSchema,
  updateSettings,
  updateSettingsSchema,
} from '../controllers/auth.controller.js';
import { protect } from '../middlewares/auth.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';

const router = Router();

router.post('/register', validateBody(registerSchema), register);
router.post('/login', validateBody(loginSchema), login);
router.post('/logout', logout);
router.get('/me', protect, getMe);
router.put('/settings', protect, validateBody(updateSettingsSchema), updateSettings);

export default router;
