const db = require('../config/database');
const jobAggregator = require('../services/jobAggregatorService');
const jobMatching = require('../services/jobMatchingService');
const notificationService = require('../services/notificationService');
const { asyncHandler, AppError } = require('../middleware/errorHandler');

exports.fetchJobs = asyncHandler(async (req, res) => {
  const { query, location, sources, linkedinUrls, indeedUrls } = req.body;
  const userIp = req.ip || req.headers['x-forwarded-for']?.split(',')[0]?.trim();
  const userAgent = req.get('user-agent');
  const result = await jobAggregator.fetchAndStoreJobs({
    query, location, sources, linkedinUrls, indeedUrls, userIp, userAgent,
  });
  res.json({ success: true, data: result });
});

exports.getJobs = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, source, remoteType, search, location } = req.query;
  const offset = (page - 1) * limit;
  let sql = 'SELECT * FROM jobs WHERE is_active = true';
  const params = [];

  if (source) { params.push(source); sql += ` AND source = $${params.length}`; }
  if (remoteType) { params.push(remoteType); sql += ` AND remote_type = $${params.length}`; }
  if (location) {
    params.push(`%${location}%`);
    sql += ` AND location ILIKE $${params.length}`;
  }
  if (search) {
    params.push(`%${search}%`);
    sql += ` AND (title ILIKE $${params.length} OR company ILIKE $${params.length})`;
  }

  const countResult = await db.query(sql.replace('SELECT *', 'SELECT COUNT(*)'), params);
  params.push(limit, offset);
  sql += ` ORDER BY created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`;

  const result = await db.query(sql, params);
  res.json({
    success: true,
    data: result.rows,
    pagination: { page: +page, limit: +limit, total: +countResult.rows[0].count },
  });
});

exports.getJob = asyncHandler(async (req, res) => {
  const result = await db.query('SELECT * FROM jobs WHERE id = $1', [req.params.id]);
  if (result.rows.length === 0) throw new AppError('Job not found.', 404);
  res.json({ success: true, data: result.rows[0] });
});

exports.getMatches = asyncHandler(async (req, res) => {
  const filters = {
    minScore: req.query.minScore ? +req.query.minScore : undefined,
    remoteType: req.query.remoteType,
    salaryMin: req.query.salaryMin ? +req.query.salaryMin : undefined,
    location: req.query.location,
    source: req.query.source,
    search: req.query.search,
    recommended: req.query.recommended === 'true',
    limit: req.query.limit ? +req.query.limit : 50,
  };
  const matches = await jobMatching.getUserMatches(req.user.id, filters);
  res.json({ success: true, data: matches });
});

exports.triggerMatching = asyncHandler(async (req, res) => {
  const { jobIds, search, location, source } = req.body;
  const filters = { jobIds, search, location, source };
  const matchResults = await jobMatching.matchUserWithJobs(req.user.id, filters);
  const io = req.app.get('io');

  for (const { match, job } of matchResults) {
    if (match.match_score >= 75) {
      await notificationService.processMatchNotification(match, job, req.user, io);
    }
  }

  res.json({
    success: true,
    data: {
      matchesCreated: matchResults.length,
      matchesFound: matchResults.filter((m) => m.match.match_score >= 75).length,
    },
  });
});

exports.runWorkflow = asyncHandler(async (req, res) => {
  const startTime = Date.now();
  const io = req.app.get('io');

  try {
    const { stats } = await jobAggregator.fetchAndStoreJobs({
      query: req.body.query || 'software developer',
      sources: req.body.sources || ['adzuna', 'jsearch', 'linkedin', 'indeed'],
      linkedinUrls: req.body.linkedinUrls || [],
      indeedUrls: req.body.indeedUrls || [],
    });

    const allMatches = await jobMatching.matchAllActiveUsers({
      search: req.body.query,
      location: req.body.location,
    });
    let notificationsSent = 0;

    for (const { match, job } of allMatches) {
      const userResult = await db.query('SELECT * FROM users WHERE id = $1', [match.user_id]);
      if (userResult.rows.length > 0) {
        await notificationService.processMatchNotification(match, job, userResult.rows[0], io);
        notificationsSent++;
      }
    }

    const executionTime = Date.now() - startTime;
    await db.query(
      `INSERT INTO workflow_logs (workflow_name, status, jobs_fetched, jobs_stored, users_processed, matches_created, notifications_sent, execution_time_ms)
       VALUES ('job_matching_cron', 'completed', $1, $2, $3, $4, $5, $6)`,
      [stats.fetched, stats.stored, allMatches.length, allMatches.length, notificationsSent, executionTime]
    );

    res.json({
      success: true,
      data: { jobsFetched: stats.fetched, jobsStored: stats.stored, matchesCreated: allMatches.length, notificationsSent, executionTimeMs: executionTime },
    });
  } catch (error) {
    await db.query(
      `INSERT INTO workflow_logs (workflow_name, status, error_message, execution_time_ms)
       VALUES ('job_matching_cron', 'failed', $1, $2)`,
      [error.message, Date.now() - startTime]
    );
    throw error;
  }
});
