const db = require('../config/database');
const { asyncHandler } = require('../middleware/errorHandler');

exports.getDashboard = asyncHandler(async (req, res) => {
  const [jobsToday, matchesToday, notificationsToday, topSkills, matchTrends, totals] = await Promise.all([
    db.query(`SELECT COUNT(*) FROM jobs WHERE created_at >= CURRENT_DATE`),
    db.query(`SELECT COUNT(*) FROM job_matches WHERE created_at >= CURRENT_DATE`),
    db.query(`SELECT COUNT(*) FROM notifications WHERE created_at >= CURRENT_DATE`),
    db.query(
      `SELECT skill_name, COUNT(*) as count FROM resume_skills
       GROUP BY skill_name ORDER BY count DESC LIMIT 10`
    ),
    db.query(
      `SELECT DATE(created_at) as date, COUNT(*) as matches, AVG(match_score) as avg_score
       FROM job_matches WHERE created_at >= CURRENT_DATE - INTERVAL '30 days'
       GROUP BY DATE(created_at) ORDER BY date`
    ),
    db.query(
      `SELECT
        (SELECT COUNT(*) FROM jobs WHERE is_active = true) as total_jobs,
        (SELECT COUNT(*) FROM job_matches) as total_matches,
        (SELECT COUNT(*) FROM notifications) as total_notifications,
        (SELECT COUNT(*) FROM users WHERE is_active = true) as active_users,
        (SELECT COUNT(*) FROM resumes) as total_resumes`
    ),
  ]);

  res.json({
    success: true,
    data: {
      today: {
        jobsScanned: +jobsToday.rows[0].count,
        jobsMatched: +matchesToday.rows[0].count,
        notificationsSent: +notificationsToday.rows[0].count,
      },
      totals: totals.rows[0],
      topSkills: topSkills.rows,
      matchTrends: matchTrends.rows,
    },
  });
});

exports.getUserAnalytics = asyncHandler(async (req, res) => {
  const result = await db.query(
    `SELECT
      (SELECT COUNT(*) FROM job_matches WHERE user_id = $1) as total_matches,
      (SELECT COUNT(*) FROM job_matches WHERE user_id = $1 AND recommended = true) as recommended_matches,
      (SELECT AVG(match_score) FROM job_matches WHERE user_id = $1) as avg_match_score,
      (SELECT COUNT(*) FROM notifications WHERE user_id = $1) as total_notifications,
      (SELECT COUNT(*) FROM notifications WHERE user_id = $1 AND is_read = false) as unread_notifications`,
    [req.user.id]
  );
  res.json({ success: true, data: result.rows[0] });
});
