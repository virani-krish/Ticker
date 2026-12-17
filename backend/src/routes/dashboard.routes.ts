import { Router } from 'express';
import {
  getDashboardCategoryStats,
  getDashboardDaily,
  getDashboardSummary,
  getDashboardWeekly,
} from '../controllers/dashboard.controller.js';
import { protect } from '../middlewares/auth.middleware.js';

const router = Router();
router.use(protect);

router.get('/summary', getDashboardSummary);
router.get('/daily', getDashboardDaily);
router.get('/weekly', getDashboardWeekly);
router.get('/category-stats', getDashboardCategoryStats);

export default router;
