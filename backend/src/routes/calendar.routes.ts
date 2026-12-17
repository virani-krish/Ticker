import { Router } from 'express';
import { getCalendarEvents } from '../controllers/calendar.controller.js';
import { protect } from '../middlewares/auth.middleware.js';

const router = Router();
router.use(protect);

router.get('/events', getCalendarEvents);

export default router;
