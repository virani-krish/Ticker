import { Router } from 'express';
import {
  getCustomReport,
  getDailyReport,
  getMonthlyReport,
  getWeeklyReport,
} from '../controllers/analytics.controller.js';
import { protect } from '../middlewares/auth.middleware.js';

const router = Router();
router.use(protect);

router.get('/daily', getDailyReport);
router.get('/weekly', getWeeklyReport);
router.get('/monthly', getMonthlyReport);
router.get('/custom', getCustomReport);

export default router;
