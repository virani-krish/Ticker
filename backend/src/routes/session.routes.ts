import { Router } from 'express';
import {
  deleteManualSession,
  getActiveSession,
  getActivityHistory,
  updateManualSession,
  updateManualSessionSchema,
} from '../controllers/session.controller.js';
import { protect } from '../middlewares/auth.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';

const router = Router();
router.use(protect);

router.get('/active', getActiveSession);
router.get('/', getActivityHistory);
router.put('/:sessionId', validateBody(updateManualSessionSchema), updateManualSession);
router.delete('/:sessionId', deleteManualSession);

export default router;
