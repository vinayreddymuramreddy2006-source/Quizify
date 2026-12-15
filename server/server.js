const path = require('path');
const http = require('http');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const { Server } = require('socket.io');

dotenv.config({ path: path.join(__dirname, '.env') });

const app = require('./app');
const { connectDB } = require('./config/db');
const { registerLiveSocketHandlers } = require('./controllers/liveQuizController');

const PORT = Number(process.env.PORT) || 5000;
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin(origin, callback) {
      if (app.isOriginAllowed(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Socket CORS blocked origin: ${origin}`));
    },
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

registerLiveSocketHandlers(io);

const startServer = async () => {
  const dbResult = await connectDB();
  if (!dbResult.connected) {
    console.warn(`Starting HTTP server without active DB connection (${dbResult.reason})`);
  }

  server.listen(PORT, () => {
    console.log(
      `Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`
    );
  });
};

const shutdown = async (signal) => {
  console.log(`${signal} received. Closing server...`);
  server.close(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
    process.exit(0);
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Rejection:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});

startServer();
