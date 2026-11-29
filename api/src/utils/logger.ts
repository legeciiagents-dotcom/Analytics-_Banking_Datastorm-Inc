import pino, { type Logger } from 'pino';

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  redact: {
    paths: [
      'password',
      'token',
      'accessToken',
      'credential',
      'publicToken',
      'authorization',
      '*.password',
      '*.token',
      '*.accessToken',
      '*.credential',
      '*.publicToken',
      '*.authorization',
    ],
    censor: '[redacted]',
  },
});

export function getLogger(name?: string): Logger {
  return name ? logger.child({ module: name }) : logger;
}
