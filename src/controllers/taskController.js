import Task from '../models/Task.js';
import User from '../models/User.js';
import { logActivity } from '../utils/logger.js';
import { recordFeedActivity, sendNotification } from '../utils/activityHelper.js';

/**
 * Helper to check if the current user can access a task.
 */
const canAccessTask = (user, task) => {
  if (user.role === 'Admin') return true;
  const userId = String(user._id);
  const assignedId = task.assignedTo?._id ? String(task.assignedTo._id) : String(task.assignedTo || '');
  const creatorId = task.createdBy?._id ? String(task.createdBy._id) : String(task.createdBy || '');
  return assignedId === userId || creatorId === userId;
};

/**
 * GET /api/tasks
 * List tasks (all for Admin; assigned/created for Member) with search, filter, sort, and dashboard stats.
 */
export const getTasks = async (req, res, next) => {
  try {
    const { search, status, priority, sortBy = 'createdAt', order = 'desc' } = req.query;

    // Base RBAC filter
    const baseFilter =
      req.user.role === 'Admin'
        ? {}
        : {
            $or: [{ assignedTo: req.user._id }, { createdBy: req.user._id }],
          };

    // Build query filter
    const queryFilter = { ...baseFilter };
    if (status && status !== 'All') {
      queryFilter.status = status;
    }
    if (priority && priority !== 'All') {
      queryFilter.priority = priority;
    }
    if (search && search.trim()) {
      queryFilter.title = { $regex: search.trim(), $options: 'i' };
    }

    // Sorting
    let tasks = await Task.find(queryFilter)
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email role')
      .sort({ createdAt: -1 });

    if (sortBy === 'dueDate') {
      tasks.sort((a, b) => {
        const da = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
        const db = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
        return order === 'asc' ? da - db : db - da;
      });
    } else if (sortBy === 'priority') {
      const rank = { High: 3, Medium: 2, Low: 1 };
      tasks.sort((a, b) =>
        order === 'asc' ? rank[a.priority] - rank[b.priority] : rank[b.priority] - rank[a.priority]
      );
    } else if (order === 'asc') {
      tasks.reverse();
    }

    // Calculate dashboard stats across all authorized tasks (ignoring current search/filter)
    const allAuthorized = await Task.find(baseFilter).select('status');
    const stats = {
      total: allAuthorized.length,
      pending: allAuthorized.filter((t) => t.status === 'Pending').length,
      inProgress: allAuthorized.filter((t) => t.status === 'In Progress').length,
      completed: allAuthorized.filter((t) => t.status === 'Completed').length,
    };

    res.status(200).json({ tasks, stats });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/tasks/assigned
 * List tasks assigned to the logged-in user (or ?userId=... for Admin).
 */
export const getAssignedTasks = async (req, res, next) => {
  try {
    const targetUserId =
      req.user.role === 'Admin' && req.query.userId ? req.query.userId : req.user._id;

    const tasks = await Task.find({ assignedTo: targetUserId })
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email role')
      .sort({ createdAt: -1 });

    res.status(200).json({ tasks });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/tasks/:id
 * Get a single task by ID (with RBAC check).
 */
export const getTaskById = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id)
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email role');

    if (!task) {
      return res.status(404).json({ message: 'Task not found.' });
    }

    if (!canAccessTask(req.user, task)) {
      return res.status(403).json({ message: 'Forbidden: You cannot view this task.' });
    }

    res.status(200).json({ task });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/tasks
 * Create a new task. Only Admins can assign tasks to other users.
 */
export const createTask = async (req, res, next) => {
  try {
    const { title, description, priority, status, dueDate, assignedTo } = req.body;

    // RBAC: Members cannot assign tasks to other users
    let finalAssignedTo = null;
    if (assignedTo) {
      if (req.user.role !== 'Admin' && String(assignedTo) !== String(req.user._id)) {
        return res.status(403).json({ message: 'Only Admins can assign tasks to other members.' });
      }
      finalAssignedTo = assignedTo;
    } else if (req.user.role === 'Member') {
      finalAssignedTo = req.user._id;
    }

    const task = await Task.create({
      title,
      description,
      priority,
      status,
      dueDate: dueDate || null,
      assignedTo: finalAssignedTo,
      createdBy: req.user._id,
    });

    const populated = await Task.findById(task._id)
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email role');

    const io = req.app.get('io');

    logActivity('Task created', {
      action: 'TASK_CREATE',
      user: req.user._id,
      endpoint: 'POST /api/tasks',
      extra: { taskId: task._id, title: task.title },
    });

    await recordFeedActivity(io, {
      actorId: req.user._id,
      action: 'TASK_CREATE',
      details: `${req.user.name} created task "${task.title}"`,
      taskId: task._id,
    });

    if (finalAssignedTo && String(finalAssignedTo) !== String(req.user._id)) {
      await sendNotification(io, {
        recipientId: finalAssignedTo,
        senderId: req.user._id,
        taskId: task._id,
        type: 'TASK_ASSIGNED',
        message: `${req.user.name} assigned you a new task: "${task.title}"`,
      });
    }

    res.status(201).json({ task: populated });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/tasks/:id
 * Update task details or status.
 */
export const updateTask = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ message: 'Task not found.' });
    }

    if (!canAccessTask(req.user, task)) {
      return res.status(403).json({ message: 'Forbidden: You cannot update this task.' });
    }

    const { title, description, priority, status, dueDate, assignedTo } = req.body;

    // RBAC: Only Admin can change assignedTo to another user
    if (assignedTo !== undefined && String(assignedTo || '') !== String(task.assignedTo || '')) {
      if (req.user.role !== 'Admin') {
        return res.status(403).json({ message: 'Only Admins can reassign tasks.' });
      }
    }

    const previousAssignee = task.assignedTo ? String(task.assignedTo) : null;
    const previousStatus = task.status;

    if (title !== undefined) task.title = title;
    if (description !== undefined) task.description = description;
    if (priority !== undefined) task.priority = priority;
    if (status !== undefined) task.status = status;
    if (dueDate !== undefined) task.dueDate = dueDate || null;
    if (assignedTo !== undefined && req.user.role === 'Admin') {
      task.assignedTo = assignedTo || null;
    }

    await task.save();

    const populated = await Task.findById(task._id)
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email role');

    const io = req.app.get('io');

    logActivity('Task updated', {
      action: 'TASK_UPDATE',
      user: req.user._id,
      endpoint: `PATCH /api/tasks/${task._id}`,
      extra: { taskId: task._id, status: task.status },
    });

    await recordFeedActivity(io, {
      actorId: req.user._id,
      action: 'TASK_UPDATE',
      details: `${req.user.name} updated "${task.title}" (${task.status})`,
      taskId: task._id,
    });

    // Notify newly assigned user
    const newAssignee = task.assignedTo?._id ? String(task.assignedTo._id) : null;
    if (newAssignee && newAssignee !== previousAssignee && newAssignee !== String(req.user._id)) {
      await sendNotification(io, {
        recipientId: newAssignee,
        senderId: req.user._id,
        taskId: task._id,
        type: 'TASK_ASSIGNED',
        message: `${req.user.name} assigned you to "${task.title}"`,
      });
    } else if (status && status !== previousStatus) {
      // Notify creator or assignee about status change
      const notifyTarget =
        String(task.createdBy) !== String(req.user._id) ? task.createdBy : newAssignee;
      if (notifyTarget && String(notifyTarget) !== String(req.user._id)) {
        await sendNotification(io, {
          recipientId: notifyTarget,
          senderId: req.user._id,
          taskId: task._id,
          type: 'TASK_UPDATED',
          message: `${req.user.name} changed "${task.title}" to ${task.status}`,
        });
      }
    }

    res.status(200).json({ task: populated });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/tasks/:id/assign
 * Admin only: Assign a task to a specific user.
 */
export const assignTask = async (req, res, next) => {
  try {
    const { assignedTo } = req.body;
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ message: 'Task not found.' });
    }

    if (assignedTo) {
      const targetUser = await User.findById(assignedTo);
      if (!targetUser) {
        return res.status(404).json({ message: 'Target user not found.' });
      }
    }

    task.assignedTo = assignedTo || null;
    await task.save();

    const populated = await Task.findById(task._id)
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email role');

    const io = req.app.get('io');

    logActivity('Task assigned', {
      action: 'TASK_ASSIGN',
      user: req.user._id,
      endpoint: `PATCH /api/tasks/${task._id}/assign`,
      extra: { taskId: task._id, assignedTo },
    });

    if (assignedTo) {
      await recordFeedActivity(io, {
        actorId: req.user._id,
        action: 'TASK_ASSIGN',
        details: `${req.user.name} assigned "${task.title}" to ${populated.assignedTo?.name}`,
        taskId: task._id,
      });

      if (String(assignedTo) !== String(req.user._id)) {
        await sendNotification(io, {
          recipientId: assignedTo,
          senderId: req.user._id,
          taskId: task._id,
          type: 'TASK_ASSIGNED',
          message: `${req.user.name} assigned you to "${task.title}"`,
        });
      }
    }

    res.status(200).json({ task: populated });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/tasks/:id
 * Admin only: Delete a task.
 */
export const deleteTask = async (req, res, next) => {
  try {
    const task = await Task.findByIdAndDelete(req.params.id);
    if (!task) {
      return res.status(404).json({ message: 'Task not found.' });
    }

    const io = req.app.get('io');

    logActivity('Task deleted', {
      action: 'TASK_DELETE',
      user: req.user._id,
      endpoint: `DELETE /api/tasks/${req.params.id}`,
      extra: { taskId: task._id, title: task.title },
    });

    await recordFeedActivity(io, {
      actorId: req.user._id,
      action: 'TASK_DELETE',
      details: `${req.user.name} deleted task "${task.title}"`,
    });

    res.status(200).json({ message: 'Task deleted successfully.' });
  } catch (error) {
    next(error);
  }
};
