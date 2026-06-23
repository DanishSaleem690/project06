const db = require('../config/database');
const { asyncHandler } = require('../middleware/errorHandler');

exports.getUsers = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const offset = (page - 1) * limit;
  const countResult = await db.query('SELECT COUNT(*) FROM users');
  const result = await db.query(
    `SELECT id, email, first_name, last_name, role, is_active, created_at
     FROM users ORDER BY created_at DESC LIMIT $1 OFFSET $2`,
    [limit, offset]
  );
  res.json({
    success: true,
    data: result.rows,
    pagination: { page: +page, limit: +limit, total: +countResult.rows[0].count },
  });
});

exports.getAllResumes = asyncHandler(async (req, res) => {
  const result = await db.query(
    `SELECT r.*, u.email as user_email FROM resumes r
     INNER JOIN users u ON u.id = r.user_id ORDER BY r.created_at DESC LIMIT 100`
  );
  res.json({ success: true, data: result.rows });
});

exports.getAllJobs = asyncHandler(async (req, res) => {
  const result = await db.query('SELECT * FROM jobs ORDER BY created_at DESC LIMIT 100');
  res.json({ success: true, data: result.rows });
});

exports.getAllNotifications = asyncHandler(async (req, res) => {
  const result = await db.query(
    `SELECT n.*, u.email as user_email FROM notifications n
     INNER JOIN users u ON u.id = n.user_id ORDER BY n.created_at DESC LIMIT 100`
  );
  res.json({ success: true, data: result.rows });
});

exports.getWorkflowLogs = asyncHandler(async (req, res) => {
  const result = await db.query('SELECT * FROM workflow_logs ORDER BY created_at DESC LIMIT 50');
  res.json({ success: true, data: result.rows });
});

exports.getApiUsage = asyncHandler(async (req, res) => {
  const result = await db.query(
    `SELECT service, COUNT(*) as calls, SUM(tokens_used) as total_tokens,
            SUM(cost_estimate) as total_cost, DATE(created_at) as date
     FROM api_usage GROUP BY service, DATE(created_at) ORDER BY date DESC LIMIT 30`
  );
  res.json({ success: true, data: result.rows });
});

exports.toggleUserStatus = asyncHandler(async (req, res) => {
  const result = await db.query(
    'UPDATE users SET is_active = NOT is_active WHERE id = $1 RETURNING id, email, is_active',
    [req.params.id]
  );
  res.json({ success: true, data: result.rows[0] });
});
