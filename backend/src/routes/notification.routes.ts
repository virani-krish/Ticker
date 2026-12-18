import { Router } from 'express';
import {
  getNotifications,
  getPushConfig,
  markAllNotificationsRead,
  markNotificationRead,
  sendTestPush,
  subscribePush,
  subscribePushSchema,
  unsubscribePush,
  unsubscribePushSchema,
} from '../controllers/notification.controller.js';
import { protect } from '../middlewares/auth.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';

const router = Router();
router.use(protect);

router.get('/', getNotifications);
router.get('/push/config', getPushConfig);
router.post('/push/subscribe', validateBody(subscribePushSchema), subscribePush);
router.post('/push/unsubscribe', validateBody(unsubscribePushSchema), unsubscribePush);
router.post('/push/test', sendTestPush);
router.patch('/read-all', markAllNotificationsRead);
router.patch('/:id/read', markNotificationRead);

export default router;
