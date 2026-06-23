const nodemailer = require('nodemailer');
const config = require('../config');
const db = require('../config/database');

let transporter = null;

const getTransporter = () => {
  if (!transporter && config.smtp.host) {
    transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth: { user: config.smtp.user, pass: config.smtp.pass },
    });
  }
  return transporter;
};

const sendEmail = async (to, subject, html) => {
  const transport = getTransporter();
  if (!transport) {
    console.warn('SMTP not configured, skipping email');
    return { success: false, reason: 'SMTP not configured' };
  }

  try {
    await transport.sendMail({
      from: config.smtp.from,
      to,
      subject,
      html,
    });
    return { success: true };
  } catch (error) {
    console.error('Email send error:', error.message);
    return { success: false, reason: error.message };
  }
};

const sendJobMatchEmail = async (user, job, matchScore) => {
  const subject = `New Job Match Found (${matchScore}%)`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #2563eb;">New Job Match Found!</h2>
      <p>Hi ${user.first_name || 'there'},</p>
      <p>We found a new job matching your resume.</p>
      <div style="background: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
        <p><strong>Position:</strong> ${job.title}</p>
        <p><strong>Company:</strong> ${job.company}</p>
        <p><strong>Location:</strong> ${job.location || 'Not specified'}</p>
        <p><strong>Salary:</strong> ${job.salary || 'Not disclosed'}</p>
        <p><strong>Match Score:</strong> <span style="color: #16a34a; font-weight: bold;">${matchScore}%</span></p>
      </div>
      <a href="${job.apply_url}" style="display: inline-block; background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px;">
        Apply Now
      </a>
      <p style="margin-top: 20px; color: #6b7280; font-size: 12px;">
        You're receiving this because you enabled job match notifications.
      </p>
    </div>`;

  return sendEmail(user.email, subject, html);
};

const sendTelegramNotification = async (chatId, job, matchScore) => {
  if (!config.telegram.botToken || !chatId) {
    return { success: false, reason: 'Telegram not configured' };
  }

  const message = `🎯 *New Job Match (${matchScore}%)*\n\n` +
    `*${job.title}*\n` +
    `🏢 ${job.company}\n` +
    `📍 ${job.location || 'Not specified'}\n` +
    `💰 ${job.salary || 'Not disclosed'}\n\n` +
    `[Apply Now](${job.apply_url})`;

  try {
    const url = `https://api.telegram.org/bot${config.telegram.botToken}/sendMessage`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'Markdown',
        disable_web_page_preview: false,
      }),
    });

    const data = await response.json();
    return { success: data.ok, reason: data.description };
  } catch (error) {
    console.error('Telegram send error:', error.message);
    return { success: false, reason: error.message };
  }
};

const createNotification = async (userId, jobMatchId, title, message, data = {}) => {
  const result = await db.query(
    `INSERT INTO notifications (user_id, job_match_id, type, title, message, data)
     VALUES ($1, $2, 'job_match', $3, $4, $5) RETURNING *`,
    [userId, jobMatchId, title, message, JSON.stringify(data)]
  );
  return result.rows[0];
};

const processMatchNotification = async (match, job, user, io = null) => {
  const prefs = await db.query('SELECT * FROM user_preferences WHERE user_id = $1', [user.id]);
  const preferences = prefs.rows[0] || { email_notifications: true, telegram_notifications: false, min_match_score: 75 };

  if (match.match_score < (preferences.min_match_score || 75)) return null;

  const notification = await createNotification(
    user.id,
    match.id,
    job.title,
    `New job match at ${job.company} with ${match.match_score}% compatibility`,
    { title: job.title, company: job.company, matchScore: match.match_score, applyUrl: job.apply_url, location: job.location, salary: job.salary }
  );

  let emailSent = false;
  let telegramSent = false;

  if (preferences.email_notifications !== false) {
    const emailResult = await sendJobMatchEmail(user, job, match.match_score);
    emailSent = emailResult.success;
  }

  if (preferences.telegram_notifications && user.telegram_chat_id) {
    const telegramResult = await sendTelegramNotification(user.telegram_chat_id, job, match.match_score);
    telegramSent = telegramResult.success;
  }

  await db.query(
    'UPDATE notifications SET email_sent = $1, telegram_sent = $2 WHERE id = $3',
    [emailSent, telegramSent, notification.id]
  );

  await db.query('UPDATE job_matches SET notified = true WHERE id = $1', [match.id]);

  if (io) {
    io.to(`user:${user.id}`).emit('notification', {
      id: notification.id,
      title: job.title,
      company: job.company,
      matchScore: match.match_score,
      applyUrl: job.apply_url,
      location: job.location,
      salary: job.salary,
      createdAt: notification.created_at,
    });
  }

  return notification;
};

const getUserNotifications = async (userId, { limit = 50, unreadOnly = false } = {}) => {
  let query = 'SELECT * FROM notifications WHERE user_id = $1';
  const params = [userId];

  if (unreadOnly) query += ' AND is_read = false';

  params.push(limit);
  query += ` ORDER BY created_at DESC LIMIT $${params.length}`;

  const result = await db.query(query, params);
  return result.rows;
};

const markAsRead = async (notificationId, userId) => {
  await db.query(
    'UPDATE notifications SET is_read = true WHERE id = $1 AND user_id = $2',
    [notificationId, userId]
  );
};

const markAllAsRead = async (userId) => {
  await db.query('UPDATE notifications SET is_read = true WHERE user_id = $1 AND is_read = false', [userId]);
};

module.exports = {
  sendEmail,
  sendJobMatchEmail,
  sendTelegramNotification,
  createNotification,
  processMatchNotification,
  getUserNotifications,
  markAsRead,
  markAllAsRead,
};
