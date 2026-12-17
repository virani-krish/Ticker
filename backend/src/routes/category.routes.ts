import { Router } from 'express';
import {
  createCategory,
  createCategorySchema,
  deleteCategory,
  getCategories,
  updateCategory,
  updateCategorySchema,
} from '../controllers/category.controller.js';
import { protect } from '../middlewares/auth.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';

const router = Router();
router.use(protect);

router.get('/', getCategories);
router.post('/', validateBody(createCategorySchema), createCategory);
router.put('/:id', validateBody(updateCategorySchema), updateCategory);
router.delete('/:id', deleteCategory);

export default router;
