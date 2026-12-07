import winston from 'winston';
import path from 'path';
import fs from 'fs';

// Ensure logs directory exists
const logsDir = path.resolve('logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

const logger = winston.createLogger({
  level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'pulseworks-ai-backend' },
  transports: [
    new winston.transports.File({
      filename: path.join(logsDir, 'error.log'),
      level: 'error',
    }),
    new winston.transports.File({
      filename: path.join(logsDir, 'app.log'),
    }),
  ],
});

// Also log to console in development so students can see logs easily
if (process.env.NODE_ENV !== 'production') {
  logger.add(
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.printf(({ timestamp, level, message, action, user, endpoint }) => {
          const meta = [
            action ? `action=${action}` : null,
            user ? `user=${user}` : null,
            endpoint ? `endpoint=${endpoint}` : null,
          ]
            .filter(Boolean)
            .join(' ');
          return `${timestamp} [${level}]: ${message}${meta ? ` (${meta})` : ''}`;
        })
      ),
    })
  );
}

/**
 * Helper to log structured activity events consistently.
 */
export const logActivity = (message, { action, user = null, endpoint = null, extra = {} } = {}) => {
  logger.info(message, {
    action,
    user: user ? String(user) : 'anonymous',
    endpoint,
    ...extra,
  });
};

export default logger;
