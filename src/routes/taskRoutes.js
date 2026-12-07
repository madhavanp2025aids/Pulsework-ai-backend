import express from 'express';
import {
  getTasks,
  getAssignedTasks,
  getTaskById,
  createTask,
  updateTask,
  assignTask,
  deleteTask,
} from '../controllers/taskController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { createTaskSchema, updateTaskSchema } from '../utils/validators.js';

const router = express.Router();

router.use(protect);

router.get('/', getTasks);
router.get('/assigned', getAssignedTasks);
router.get('/:id', getTaskById);
router.post('/', validate(createTaskSchema), createTask);
router.patch('/:id', validate(updateTaskSchema), updateTask);
router.patch('/:id/assign', authorize('Admin'), assignTask);
router.delete('/:id', authorize('Admin'), deleteTask);

export default router;
