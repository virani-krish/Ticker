import { Router } from 'express';
import {
  createReminder,
  createReminderSchema,
  deleteReminder,
  getReminders,
  updateReminder,
  updateReminderSchema,
} from '../controllers/reminder.controller.js';
import { protect } from '../middlewares/auth.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';

const router = Router();
router.use(protect);

router.get('/', getReminders);
router.post('/', validateBody(createReminderSchema), createReminder);
router.put('/:id', validateBody(updateReminderSchema), updateReminder);
router.delete('/:id', deleteReminder);

export default router;
