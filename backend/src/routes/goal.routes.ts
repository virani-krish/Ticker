import { Router } from 'express';
import {
  createGoal,
  createGoalSchema,
  deleteGoal,
  getGoals,
  updateGoal,
  updateGoalSchema,
} from '../controllers/goal.controller.js';
import { protect } from '../middlewares/auth.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';

const router = Router();
router.use(protect);

router.get('/', getGoals);
router.post('/', validateBody(createGoalSchema), createGoal);
router.put('/:id', validateBody(updateGoalSchema), updateGoal);
router.delete('/:id', deleteGoal);

export default router;
