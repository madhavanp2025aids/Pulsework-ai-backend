import { GoogleGenerativeAI } from '@google/generative-ai';
import Task from '../models/Task.js';
import { logActivity } from '../utils/logger.js';

/**
 * POST /api/ai/summarize
 * Generate a concise AI summary for a task description using Gemini API.
 */
export const summarizeTask = async (req, res, next) => {
  try {
    const { taskId, title, description } = req.body;

    if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'your_gemini_api_key') {
      return res.status(503).json({
        message: 'Gemini API key is not configured. Please set GEMINI_API_KEY in backend/.env.',
      });
    }

    // If taskId is provided, verify the user has access to that task
    let task = null;
    if (taskId) {
      task = await Task.findById(taskId);
      if (!task) {
        return res.status(404).json({ message: 'Task not found.' });
      }
      const userId = String(req.user._id);
      const canAccess =
        req.user.role === 'Admin' ||
        String(task.assignedTo || '') === userId ||
        String(task.createdBy || '') === userId;

      if (!canAccess) {
        return res.status(403).json({ message: 'Forbidden: You cannot summarize this task.' });
      }
    }

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    const prompt = `Summarize this team task clearly in 2-3 concise sentences and list 2-3 key action items in plain text (no markdown headers or HTML).\n\nTask Title: ${title || task?.title || 'Untitled Task'}\nDescription: ${description}`;

    const result = await model.generateContent(prompt);
    const summaryText = result.response.text().trim();

    if (task) {
      task.aiSummary = summaryText;
      await task.save();
    }

    logActivity('AI summary generated', {
      action: 'AI_SUMMARIZE',
      user: req.user._id,
      endpoint: 'POST /api/ai/summarize',
      extra: { taskId: taskId || null },
    });

    res.status(200).json({ summary: summaryText });
  } catch (error) {
    next(error);
  }
};
