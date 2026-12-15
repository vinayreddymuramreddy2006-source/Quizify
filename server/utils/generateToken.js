const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const AUTH_COOKIE_NAME = 'quizify_token';
const CSRF_COOKIE_NAME = 'quizify_csrf';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }
  return secret;
};

const generateToken = (user) => {
  return jwt.sign(
    {
      id: user._id.toString(),
      role: user.role,
    },
    getJwtSecret(),
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    }
  );
};

const generateCsrfToken = () => {
  return crypto.randomBytes(32).toString('hex');
};

const getBaseCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
    maxAge: SEVEN_DAYS_MS,
  };
};

const getAuthCookieOptions = () => ({
  ...getBaseCookieOptions(),
  httpOnly: true,
});

const getCsrfCookieOptions = () => ({
  ...getBaseCookieOptions(),
  httpOnly: false,
});

const setAuthCookies = (res, user) => {
  const token = generateToken(user);
  const csrfToken = generateCsrfToken();

  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
  res.cookie(CSRF_COOKIE_NAME, csrfToken, getCsrfCookieOptions());

  return { token, csrfToken };
};

const clearAuthCookies = (res) => {
  const isProduction = process.env.NODE_ENV === 'production';
  const baseClearOptions = {
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
  };

  res.clearCookie(AUTH_COOKIE_NAME, { ...baseClearOptions, httpOnly: true });
  res.clearCookie(CSRF_COOKIE_NAME, { ...baseClearOptions, httpOnly: false });
};

module.exports = {
  AUTH_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  generateToken,
  generateCsrfToken,
  getAuthCookieOptions,
  getCsrfCookieOptions,
  setAuthCookies,
  clearAuthCookies,
};
