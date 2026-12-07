import express from 'express';
import {
  getAllUsers,
  getTeamMembers,
  getUserById,
  updateUserByAdmin,
} from '../controllers/userController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { updateUserAdminSchema } from '../utils/validators.js';

const router = express.Router();

router.use(protect);

// Any logged-in user can view active teammates for chat
router.get('/team', getTeamMembers);

// Admin-only user management routes
router.get('/', authorize('Admin'), getAllUsers);
router.get('/:id', authorize('Admin'), getUserById);
router.patch('/:id', authorize('Admin'), validate(updateUserAdminSchema), updateUserByAdmin);

export default router;
