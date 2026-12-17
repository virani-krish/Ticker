import { Router } from 'express';
import {
  createTask,
  createTaskSchema,
  deleteTask,
  getTaskById,
  getTasks,
  updateTask,
  updateTaskSchema,
} from '../controllers/task.controller.js';
import {
  addManualTimeHandler,
  getTaskSessions,
  manualTimeSchema,
  pauseTaskTimerHandler,
  resumeTaskTimerHandler,
  startTaskTimerHandler,
  startTimerSchema,
  stopTaskTimerHandler,
  stopTimerSchema,
} from '../controllers/session.controller.js';
import { protect } from '../middlewares/auth.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';

const router = Router();
router.use(protect);

router.get('/', getTasks);
router.post('/', validateBody(createTaskSchema), createTask);
router.get('/:id', getTaskById);
router.put('/:id', validateBody(updateTaskSchema), updateTask);
router.delete('/:id', deleteTask);

// Time tracking routes on task
router.post('/:id/start', validateBody(startTimerSchema), startTaskTimerHandler);
router.post('/:id/pause', pauseTaskTimerHandler);
router.post('/:id/resume', validateBody(startTimerSchema), resumeTaskTimerHandler);
router.post('/:id/stop', validateBody(stopTimerSchema), stopTaskTimerHandler);
router.post('/:id/manual-time', validateBody(manualTimeSchema), addManualTimeHandler);
router.get('/:id/sessions', getTaskSessions);

export default router;
