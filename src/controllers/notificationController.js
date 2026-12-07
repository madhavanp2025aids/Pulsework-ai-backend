import Notification from '../models/Notification.js';
import ActivityFeed from '../models/ActivityFeed.js';

/**
 * GET /api/notifications
 * Get notifications for the logged-in user.
 */
export const getNotifications = async (req, res, next) => {
  try {
    const notifications = await Notification.find({ recipient: req.user._id })
      .populate('sender', 'name email')
      .sort({ createdAt: -1 })
      .limit(30);

    const unreadCount = await Notification.countDocuments({
      recipient: req.user._id,
      isRead: false,
    });

    res.status(200).json({ notifications, unreadCount });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/notifications/:id/read
 * Mark a single notification as read.
 */
export const markNotificationRead = async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user._id },
      { isRead: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found.' });
    }

    res.status(200).json({ notification });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/notifications/read-all
 * Mark all notifications as read for the logged-in user.
 */
export const markAllNotificationsRead = async (req, res, next) => {
  try {
    await Notification.updateMany({ recipient: req.user._id, isRead: false }, { isRead: true });
    res.status(200).json({ message: 'All notifications marked as read.' });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/notifications/activity
 * Get recent workspace activity feed.
 */
export const getActivityFeed = async (req, res, next) => {
  try {
    const activities = await ActivityFeed.find()
      .populate('actor', 'name email role')
      .sort({ createdAt: -1 })
      .limit(20);

    res.status(200).json({ activities });
  } catch (error) {
    next(error);
  }
};
