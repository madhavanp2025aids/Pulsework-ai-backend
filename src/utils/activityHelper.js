import ActivityFeed from '../models/ActivityFeed.js';
import Notification from '../models/Notification.js';

/**
 * Save a workspace activity feed entry and broadcast it via Socket.IO.
 */
export const recordFeedActivity = async (io, { actorId, action, details, taskId = null }) => {
  try {
    const entry = await ActivityFeed.create({
      actor: actorId,
      action,
      details,
      taskId,
    });
    const populated = await entry.populate('actor', 'name email role');
    if (io) {
      io.emit('activity:new', populated);
    }
    return populated;
  } catch {
    // Non-critical: don't fail the main request if feed logging fails
    return null;
  }
};

/**
 * Save a notification for a user and emit it in real time if they are online.
 */
export const sendNotification = async (
  io,
  { recipientId, senderId = null, taskId = null, type = 'TASK_UPDATED', message }
) => {
  try {
    if (!recipientId) return null;
    const notification = await Notification.create({
      recipient: recipientId,
      sender: senderId,
      task: taskId,
      type,
      message,
    });
    const populated = await notification.populate('sender', 'name email');
    if (io) {
      io.to(`user:${String(recipientId)}`).emit('notification:new', populated);
    }
    return populated;
  } catch {
    return null;
  }
};
