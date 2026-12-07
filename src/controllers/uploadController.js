import Task from '../models/Task.js';
import cloudinary, { isCloudinaryConfigured } from '../config/cloudinary.js';
import { logActivity } from '../utils/logger.js';

/**
 * Upload a file buffer to Cloudinary using upload_stream.
 */
const uploadBufferToCloudinary = (buffer, originalname) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'pulseworks_ai_attachments',
        resource_type: 'auto',
        public_id: `${Date.now()}-${originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );
    stream.end(buffer);
  });
};

/**
 * POST /api/uploads/task/:taskId
 * Upload a file attachment to Cloudinary and save its HTTPS URL to the task.
 */
export const uploadTaskAttachment = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please select a file to upload.' });
    }

    const task = await Task.findById(req.params.taskId);
    if (!task) {
      return res.status(404).json({ message: 'Task not found.' });
    }

    // RBAC check: Admin or assigned/creator can upload
    const userId = String(req.user._id);
    const isAuthorized =
      req.user.role === 'Admin' ||
      String(task.assignedTo || '') === userId ||
      String(task.createdBy || '') === userId;

    if (!isAuthorized) {
      return res.status(403).json({ message: 'Forbidden: You cannot upload files to this task.' });
    }

    if (!isCloudinaryConfigured()) {
      return res.status(503).json({
        message:
          'Cloudinary is not configured yet. Please add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET to backend/.env.',
      });
    }

    const result = await uploadBufferToCloudinary(req.file.buffer, req.file.originalname);

    task.attachments.push({
      url: result.secure_url,
      filename: req.file.originalname,
      size: req.file.size,
      mimeType: req.file.mimetype,
      publicId: result.public_id,
    });

    await task.save();

    const populated = await Task.findById(task._id)
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email role');

    logActivity('File uploaded to task', {
      action: 'TASK_UPLOAD',
      user: req.user._id,
      endpoint: `POST /api/uploads/task/${task._id}`,
      extra: { filename: req.file.originalname, size: req.file.size },
    });

    res.status(201).json({ task: populated });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/uploads/task/:taskId/:attachmentId
 * Remove an attachment from a task (Admin or task creator).
 */
export const deleteTaskAttachment = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.taskId);
    if (!task) {
      return res.status(404).json({ message: 'Task not found.' });
    }

    const isAuthorized =
      req.user.role === 'Admin' || String(task.createdBy) === String(req.user._id);
    if (!isAuthorized) {
      return res.status(403).json({ message: 'Forbidden: Only Admin or creator can remove attachments.' });
    }

    const attachment = task.attachments.id(req.params.attachmentId);
    if (!attachment) {
      return res.status(404).json({ message: 'Attachment not found.' });
    }

    if (attachment.publicId && isCloudinaryConfigured()) {
      await cloudinary.uploader.destroy(attachment.publicId).catch(() => {});
    }

    attachment.deleteOne();
    await task.save();

    const populated = await Task.findById(task._id)
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email role');

    res.status(200).json({ task: populated });
  } catch (error) {
    next(error);
  }
};
