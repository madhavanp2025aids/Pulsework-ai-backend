import express from 'express';
import { uploadTaskAttachment, deleteTaskAttachment } from '../controllers/uploadController.js';
import { protect } from '../middleware/authMiddleware.js';
import { upload } from '../middleware/uploadMiddleware.js';

const router = express.Router();

router.use(protect);

router.post('/task/:taskId', upload.single('file'), uploadTaskAttachment);
router.delete('/task/:taskId/:attachmentId', deleteTaskAttachment);

export default router;
