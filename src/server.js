import 'dotenv/config';
import http from 'http';
import { Server } from 'socket.io';

import app from './app.js';
import connectDB from './config/db.js';
import { configureCloudinary } from './config/cloudinary.js';
import { initSocket } from './sockets/socketHandler.js';
import logger from './utils/logger.js';

const server = http.createServer(app);

const clientOrigin = process.env.CLIENT_URL || 'http://localhost:5173';

// Socket.IO setup with CORS for credentials (HttpOnly cookies)
const io = new Server(server, {
  cors: {
    origin: clientOrigin,
    credentials: true,
  },
});

// Make io accessible inside Express controllers
app.set('io', io);
initSocket(io);

// Start server after connecting to MongoDB
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();
  configureCloudinary();

  server.listen(PORT, () => {
    logger.info(`Server running on port ${PORT}`, {
      action: 'SERVER_START',
    });
  });
};

startServer();
