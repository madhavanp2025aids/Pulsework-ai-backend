import Message from '../models/Message.js';

/**
 * GET /api/chat/:userId
 * Fetch 1-on-1 message history between the logged-in user and another user.
 */
export const getConversation = async (req, res, next) => {
  try {
    const otherUserId = req.params.userId;
    const myId = req.user._id;

    const messages = await Message.find({
      $or: [
        { sender: myId, recipient: otherUserId },
        { sender: otherUserId, recipient: myId },
      ],
    })
      .populate('sender', 'name email')
      .populate('recipient', 'name email')
      .sort({ createdAt: 1 })
      .limit(100);

    // Mark incoming messages from the other user as read
    await Message.updateMany(
      { sender: otherUserId, recipient: myId, isRead: false },
      { isRead: true }
    );

    res.status(200).json({ messages });
  } catch (error) {
    next(error);
  }
};
