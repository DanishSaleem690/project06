const notificationService = require('../services/notificationService');
const { asyncHandler } = require('../middleware/errorHandler');

exports.getNotifications = asyncHandler(async (req, res) => {
  const notifications = await notificationService.getUserNotifications(req.user.id, {
    limit: req.query.limit ? +req.query.limit : 50,
    unreadOnly: req.query.unreadOnly === 'true',
  });
  res.json({ success: true, data: notifications });
});

exports.markAsRead = asyncHandler(async (req, res) => {
  await notificationService.markAsRead(req.params.id, req.user.id);
  res.json({ success: true, message: 'Notification marked as read.' });
});

exports.markAllAsRead = asyncHandler(async (req, res) => {
  await notificationService.markAllAsRead(req.user.id);
  res.json({ success: true, message: 'All notifications marked as read.' });
});

exports.getUnreadCount = asyncHandler(async (req, res) => {
  const notifications = await notificationService.getUserNotifications(req.user.id, { unreadOnly: true, limit: 1000 });
  res.json({ success: true, data: { count: notifications.length } });
});
