const User = require('../models/User');
const { AppError } = require('../middleware/errorMiddleware');
const {
  CSRF_COOKIE_NAME,
  clearAuthCookies,
  generateCsrfToken,
  getCsrfCookieOptions,
  setAuthCookies,
} = require('../utils/generateToken');

const ALLOWED_PUBLIC_ROLES = ['student', 'host'];

const sanitizeUser = (user) => ({
  id: user._id,
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  profile: user.profile,
  accountStatus: user.accountStatus,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

const getCsrfToken = (req, res) => {
  const existingToken = req.cookies?.[CSRF_COOKIE_NAME];
  const csrfToken = existingToken || generateCsrfToken();

  if (!existingToken) {
    res.cookie(CSRF_COOKIE_NAME, csrfToken, getCsrfCookieOptions());
  }

  return res.status(200).json({
    success: true,
    csrfToken,
  });
};

const register = async (req, res, next) => {
  try {
    const { name, email, password, role = 'student', profile } = req.body || {};

    if (!name || !String(name).trim()) {
      return next(new AppError('Full name is required', 400));
    }

    if (!email || !String(email).trim()) {
      return next(new AppError('Email address is required', 400));
    }

    if (!password || String(password).length < 6) {
      return next(new AppError('Password must be at least 6 characters', 400));
    }

    const normalizedRole = String(role).toLowerCase().trim();
    if (normalizedRole === 'admin') {
      return next(
        new AppError('Public admin registration is not permitted', 403)
      );
    }

    if (!ALLOWED_PUBLIC_ROLES.includes(normalizedRole)) {
      return next(
        new AppError('Role must be either student or host', 400)
      );
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return next(
        new AppError('An account with this email already exists', 409)
      );
    }

    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password: String(password),
      role: normalizedRole,
      profile: profile || {},
    });

    const { csrfToken } = setAuthCookies(res, user);

    return res.status(201).json({
      success: true,
      message: 'Account created successfully',
      user: sanitizeUser(user),
      csrfToken,
    });
  } catch (error) {
    return next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !String(email).trim() || !password) {
      return next(
        new AppError('Email and password are required', 400)
      );
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user || !(await user.matchPassword(String(password)))) {
      return next(new AppError('Invalid email or password', 401));
    }

    if (user.accountStatus !== 'active') {
      return next(
        new AppError(
          `Your account is currently ${user.accountStatus}. Please contact an administrator.`,
          403
        )
      );
    }

    const { csrfToken } = setAuthCookies(res, user);

    return res.status(200).json({
      success: true,
      message: 'Signed in successfully',
      user: sanitizeUser(user),
      csrfToken,
    });
  } catch (error) {
    return next(error);
  }
};

const logout = (req, res) => {
  clearAuthCookies(res);
  return res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
};

const getMe = (req, res) => {
  return res.status(200).json({
    success: true,
    user: sanitizeUser(req.user),
  });
};

const updateProfile = async (req, res, next) => {
  try {
    const { name, profile } = req.body || {};
    const user = await User.findById(req.user._id);
    if (!user) {
      return next(new AppError('User not found', 404));
    }

    if (name !== undefined) {
      const trimmed = String(name).trim();
      if (trimmed.length < 2) {
        return next(new AppError('Name must be at least 2 characters', 400));
      }
      user.name = trimmed;
    }

    if (profile && typeof profile === 'object') {
      user.profile = {
        ...user.profile?.toObject?.(),
        avatar:
          profile.avatar !== undefined
            ? String(profile.avatar).trim()
            : user.profile?.avatar || '',
        bio:
          profile.bio !== undefined
            ? String(profile.bio).trim()
            : user.profile?.bio || '',
        institution:
          profile.institution !== undefined
            ? String(profile.institution).trim()
            : user.profile?.institution || '',
        department:
          profile.department !== undefined
            ? String(profile.department).trim()
            : user.profile?.department || '',
      };
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user: sanitizeUser(user),
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getCsrfToken,
  register,
  login,
  logout,
  getMe,
  updateProfile,
};
