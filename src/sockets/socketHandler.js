import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Message from '../models/Message.js';
import logger from '../utils/logger.js';

// Track online users: userId -> Set of active socket IDs
const onlineUsers = new Map();

/**
 * Parse a specific cookie value from the raw cookie header string.
 */
const parseCookie = (cookieHeader, name) => {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const [key, ...rest] = pair.trim().split('=');
    if (key === name) {
      return decodeURIComponent(rest.join('='));
    }
  }
  return null;
};

/**
 * Initialize Socket.IO authentication and real-time event handlers.
 */
export const initSocket = (io) => {
  // Authenticate every socket connection using the HttpOnly JWT cookie
  io.use(async (socket, next) => {
    try {
      const token = parseCookie(socket.handshake.headers.cookie, 'token');
      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('_id name email role isActive');

      if (!user || !user.isActive) {
        return next(new Error('User not found or inactive'));
      }

      socket.user = user;
      next();
    } catch {
      next(new Error('Invalid or expired socket token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = String(socket.user._id);

    // Join personal room for notifications & private messages
    socket.join(`user:${userId}`);

    // Track online status
    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }
    onlineUsers.get(userId).add(socket.id);

    // Broadcast updated list of online user IDs
    io.emit('users:online', Array.from(onlineUsers.keys()));

    logger.debug('Socket connected', {
      action: 'SOCKET_CONNECT',
      user: userId,
    });

    // Handle private chat message
    socket.on('chat:send', async ({ recipientId, content }) => {
      try {
        if (!recipientId || !content || !content.trim()) return;

        const message = await Message.create({
          sender: userId,
          recipient: recipientId,
          content: content.trim(),
        });

        const populated = await Message.findById(message._id)
          .populate('sender', 'name email')
          .populate('recipient', 'name email');

        // Deliver to both recipient and sender
        io.to(`user:${String(recipientId)}`).emit('chat:receive', populated);
        io.to(`user:${userId}`).emit('chat:receive', populated);
      } catch (error) {
        socket.emit('chat:error', { message: 'Failed to send message.' });
      }
    });

    socket.on('disconnect', () => {
      const sockets = onlineUsers.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          onlineUsers.delete(userId);
        }
      }
      io.emit('users:online', Array.from(onlineUsers.keys()));
    });
  });
};
