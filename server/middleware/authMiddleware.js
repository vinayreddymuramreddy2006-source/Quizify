const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { AppError } = require('./errorMiddleware');
const { AUTH_COOKIE_NAME, CSRF_COOKIE_NAME } = require('../utils/generateToken');

const getAllowedOrigins = () => {
  const raw = process.env.CLIENT_URL || 'http://localhost:5173';
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};

const safeTokenMatch = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) {
    return false;
  }
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
};

const isOriginAllowed = (origin) => {
  if (!origin) return true;
  const allowedOrigins = getAllowedOrigins();
  if (allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
    return true;
  }
  if (
    process.env.NODE_ENV !== 'production' &&
    /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(:\d+)?$/i.test(
      origin
    )
  ) {
    return true;
  }
  return false;
};

const csrfProtection = (req, res, next) => {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) {
    return next();
  }

  const origin = req.get('origin');
  if (!isOriginAllowed(origin)) {
    return next(new AppError('Invalid request origin', 403));
  }

  const cookieCsrf = req.cookies?.[CSRF_COOKIE_NAME];
  const headerCsrf = req.get('x-csrf-token');

  if (!safeTokenMatch(cookieCsrf, headerCsrf)) {
    return next(new AppError('Invalid or missing CSRF token', 403));
  }

  return next();
};

const protect = async (req, res, next) => {
  try {
    let token = req.cookies?.[AUTH_COOKIE_NAME];

    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return next(new AppError('Authentication required. Please sign in.', 401));
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return next(new AppError('Server authentication configuration error', 500));
    }

    const decoded = jwt.verify(token, secret);
    const user = await User.findById(decoded.id);

    if (!user) {
      return next(new AppError('Account no longer exists', 401));
    }

    if (user.accountStatus !== 'active') {
      return next(
        new AppError(
          `Your account is currently ${user.accountStatus}. Access denied.`,
          403
        )
      );
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};

const authorizeRoles = (...allowedRoles) => {
  const normalizedAllowed = allowedRoles.map((role) => role.toLowerCase());

  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required. Please sign in.', 401));
    }

    if (!normalizedAllowed.includes(req.user.role.toLowerCase())) {
      return next(
        new AppError(
          `Access denied. Required role: ${normalizedAllowed.join(' or ')}.`,
          403
        )
      );
    }

    return next();
  };
};

module.exports = {
  protect,
  authorizeRoles,
  csrfProtection,
};
