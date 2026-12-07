import User from '../models/User.js';
import Task from '../models/Task.js';
import { logActivity } from '../utils/logger.js';

/**
 * GET /api/users
 * Admin only: List all registered users.
 */
export const getAllUsers = async (req, res, next) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.status(200).json({ users });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/users/team
 * Authenticated users: List active teammates for chat and display.
 */
export const getTeamMembers = async (req, res, next) => {
  try {
    const users = await User.find({ isActive: true })
      .select('name email role department')
      .sort({ name: 1 });
    res.status(200).json({ users });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/users/:id
 * Admin only: View individual user details and their assigned tasks.
 */
export const getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const assignedTasks = await Task.find({ assignedTo: user._id })
      .select('title status priority dueDate')
      .sort({ createdAt: -1 });

    res.status(200).json({ user, assignedTasks });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/users/:id
 * Admin only: Update a user's role, active status, or department.
 */
export const updateUserByAdmin = async (req, res, next) => {
  try {
    const { role, isActive, department } = req.body;

    // Prevent an Admin from accidentally deactivating themselves
    if (String(req.params.id) === String(req.user._id) && isActive === false) {
      return res.status(400).json({ message: 'You cannot deactivate your own account.' });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      {
        ...(role !== undefined && { role }),
        ...(isActive !== undefined && { isActive }),
        ...(department !== undefined && { department }),
      },
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    logActivity('Admin updated user', {
      action: 'ADMIN_USER_UPDATE',
      user: req.user._id,
      endpoint: `PATCH /api/users/${req.params.id}`,
      extra: { targetUser: user._id, role: user.role, isActive: user.isActive },
    });

    res.status(200).json({ user });
  } catch (error) {
    next(error);
  }
};
