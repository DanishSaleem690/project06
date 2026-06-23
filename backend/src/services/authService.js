const crypto = require('crypto');
const db = require('../config/database');
const { hashPassword, comparePassword } = require('../utils/password');
const { generateToken } = require('../utils/jwt');
const { AppError } = require('../middleware/errorHandler');

const register = async ({ email, password, firstName, lastName, phone }) => {
  const existing = await db.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
  if (existing.rows.length > 0) {
    throw new AppError('Email already registered.', 409);
  }

  const passwordHash = await hashPassword(password);
  const result = await db.query(
    `INSERT INTO users (email, password_hash, first_name, last_name, phone)
     VALUES ($1, $2, $3, $4, $5) RETURNING id, email, first_name, last_name, role`,
    [email.toLowerCase(), passwordHash, firstName, lastName, phone]
  );

  const user = result.rows[0];

  await db.query(
    `INSERT INTO user_preferences (user_id) VALUES ($1)`,
    [user.id]
  );

  const token = generateToken({ userId: user.id, email: user.email, role: user.role });
  return { user, token };
};

const login = async ({ email, password }) => {
  const result = await db.query(
    'SELECT * FROM users WHERE email = $1',
    [email.toLowerCase()]
  );

  if (result.rows.length === 0) {
    throw new AppError('Invalid email or password.', 401);
  }

  const user = result.rows[0];
  if (!user.is_active) {
    throw new AppError('Account is deactivated.', 403);
  }

  const isValid = await comparePassword(password, user.password_hash);
  if (!isValid) {
    throw new AppError('Invalid email or password.', 401);
  }

  const token = generateToken({ userId: user.id, email: user.email, role: user.role });
  return {
    user: {
      id: user.id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      role: user.role,
    },
    token,
  };
};

const forgotPassword = async (email) => {
  const result = await db.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
  if (result.rows.length === 0) {
    return { message: 'If the email exists, a reset link will be sent.' };
  }

  const resetToken = crypto.randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + 3600000);

  await db.query(
    'UPDATE users SET reset_token = $1, reset_token_expires = $2 WHERE id = $3',
    [resetToken, expires, result.rows[0].id]
  );

  return { message: 'If the email exists, a reset link will be sent.', resetToken };
};

const resetPassword = async (token, newPassword) => {
  const result = await db.query(
    'SELECT id FROM users WHERE reset_token = $1 AND reset_token_expires > NOW()',
    [token]
  );

  if (result.rows.length === 0) {
    throw new AppError('Invalid or expired reset token.', 400);
  }

  const passwordHash = await hashPassword(newPassword);
  await db.query(
    'UPDATE users SET password_hash = $1, reset_token = NULL, reset_token_expires = NULL WHERE id = $2',
    [passwordHash, result.rows[0].id]
  );

  return { message: 'Password reset successfully.' };
};

const getProfile = async (userId) => {
  const result = await db.query(
    `SELECT u.id, u.email, u.first_name, u.last_name, u.phone, u.role, u.telegram_chat_id, u.created_at,
            up.desired_job_titles, up.preferred_countries, up.remote_only, up.salary_min, up.salary_max,
            up.notification_frequency, up.email_notifications, up.telegram_notifications
     FROM users u
     LEFT JOIN user_preferences up ON up.user_id = u.id
     WHERE u.id = $1`,
    [userId]
  );

  if (result.rows.length === 0) {
    throw new AppError('User not found.', 404);
  }

  return result.rows[0];
};

const updateProfile = async (userId, data) => {
  const { firstName, lastName, phone, telegramChatId } = data;
  const result = await db.query(
    `UPDATE users SET first_name = COALESCE($1, first_name), last_name = COALESCE($2, last_name),
     phone = COALESCE($3, phone), telegram_chat_id = COALESCE($4, telegram_chat_id)
     WHERE id = $5 RETURNING id, email, first_name, last_name, phone, role`,
    [firstName, lastName, phone, telegramChatId, userId]
  );
  return result.rows[0];
};

module.exports = { register, login, forgotPassword, resetPassword, getProfile, updateProfile };
