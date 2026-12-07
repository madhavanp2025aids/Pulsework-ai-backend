import User from '../models/User.js';
import { sendTokenCookie, clearTokenCookie } from '../utils/jwt.js';
import { logActivity } from '../utils/logger.js';

/**
 * POST /api/auth/register
 * Register a new user. The very first user in the database becomes Admin.
 */
export const register = async (req, res, next) => {
  try {
    const { name, email, password, department } = req.body;

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ message: 'Email is already registered.' });
    }

    // First registered user becomes Admin so a fresh workspace always has an Admin
    const userCount = await User.countDocuments();
    const role = userCount === 0 ? 'Admin' : 'Member';

    const user = await User.create({
      name,
      email,
      password,
      role,
      department: department || 'General',
    });

    sendTokenCookie(res, user._id);

    logActivity('User registered', {
      action: 'USER_REGISTER',
      user: user._id,
      endpoint: 'POST /api/auth/register',
      extra: { role: user.role },
    });

    res.status(201).json({
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/login
 * Authenticate user and store JWT in HttpOnly cookie.
 */
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'Your account is deactivated. Contact an Admin.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    sendTokenCookie(res, user._id);

    logActivity('User logged in', {
      action: 'USER_LOGIN',
      user: user._id,
      endpoint: 'POST /api/auth/login',
    });

    res.status(200).json({
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/logout
 * Clear authentication cookie.
 */
export const logout = async (req, res) => {
  clearTokenCookie(res);
  logActivity('User logged out', {
    action: 'USER_LOGOUT',
    user: req.user?._id || 'anonymous',
    endpoint: 'POST /api/auth/logout',
  });
  res.status(200).json({ message: 'Logged out successfully.' });
};

/**
 * GET /api/auth/me
 * Return currently logged-in user profile.
 */
export const getMe = async (req, res) => {
  res.status(200).json({ user: req.user });
};

/**
 * PATCH /api/auth/profile
 * Update own profile (name, department).
 */
export const updateProfile = async (req, res, next) => {
  try {
    const { name, department } = req.body;
    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      {
        ...(name && { name }),
        ...(department && { department }),
      },
      { new: true, runValidators: true }
    ).select('-password');

    logActivity('User updated own profile', {
      action: 'PROFILE_UPDATE',
      user: req.user._id,
      endpoint: 'PATCH /api/auth/profile',
    });

    res.status(200).json({ user: updatedUser });
  } catch (error) {
    next(error);
  }
};
