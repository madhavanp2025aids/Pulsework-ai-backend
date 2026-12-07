import express from 'express';
import { summarizeTask } from '../controllers/aiController.js';
import { protect } from '../middleware/authMiddleware.js';
import { aiLimiter } from '../middleware/rateLimitMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { aiSummarizeSchema } from '../utils/validators.js';

const router = express.Router();

router.post('/summarize', protect, aiLimiter, validate(aiSummarizeSchema), summarizeTask);

export default router;
