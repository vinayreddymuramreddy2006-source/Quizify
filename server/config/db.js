const mongoose = require('mongoose');

const DB_READY_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let listenersRegistered = false;

const sanitizeDbMessage = (message = '') =>
  String(message).replace(/(mongodb(?:\+srv)?:\/\/)([^@\s]+)@/gi, '$1***:***@');

const registerConnectionListeners = () => {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('connected', () => {
    console.log(
      `MongoDB connected (${mongoose.connection.host}, database: ${mongoose.connection.name})`
    );
  });

  mongoose.connection.on('error', (error) => {
    console.error(`MongoDB runtime error: ${sanitizeDbMessage(error.message)}`);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected');
  });
};

const getDatabaseStatus = () => {
  return DB_READY_STATES[mongoose.connection.readyState] || 'unknown';
};

const getDatabaseName = () => {
  return mongoose.connection.readyState === 1 ? mongoose.connection.name : null;
};

const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI?.trim();

  if (!mongoUri) {
    console.warn(
      'MONGO_URI is not set in server/.env. Database connection skipped.'
    );
    return { connected: false, reason: 'MONGO_URI is not configured' };
  }

  registerConnectionListeners();

  try {
    const conn = await mongoose.connect(mongoUri, {
      dbName: 'quizify',
      serverSelectionTimeoutMS: 8000,
    });
    return {
      connected: true,
      host: conn.connection.host,
      name: conn.connection.name,
    };
  } catch (error) {
    const safeReason = sanitizeDbMessage(error.message);
    console.error(`MongoDB connection failed: ${safeReason}`);
    return {
      connected: false,
      reason: safeReason,
    };
  }
};

module.exports = {
  connectDB,
  getDatabaseStatus,
  getDatabaseName,
};
