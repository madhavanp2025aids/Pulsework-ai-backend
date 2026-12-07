import express from 'express';
import { getConversation } from '../controllers/chatController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/:userId', getConversation);

export default router;
