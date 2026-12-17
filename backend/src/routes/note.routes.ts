import { Router } from 'express';
import {
  createNote,
  createNoteSchema,
  deleteNote,
  getNotes,
  updateNote,
  updateNoteSchema,
} from '../controllers/note.controller.js';
import { protect } from '../middlewares/auth.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';

const router = Router();
router.use(protect);

router.get('/', getNotes);
router.post('/', validateBody(createNoteSchema), createNote);
router.put('/:id', validateBody(updateNoteSchema), updateNote);
router.delete('/:id', deleteNote);

export default router;
