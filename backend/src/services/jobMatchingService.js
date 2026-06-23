const db = require('../config/database');
const config = require('../config');
const openaiService = require('./openaiService');
const { normalizeLocation } = require('./jobAggregatorService');

const createMatch = async (userId, resumeId, jobId, matchData) => {
  const result = await db.query(
    `INSERT INTO job_matches (user_id, resume_id, job_id, match_score, missing_skills, matching_skills, recommended, ai_reasoning)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (user_id, job_id) DO UPDATE SET
       match_score = EXCLUDED.match_score,
       missing_skills = EXCLUDED.missing_skills,
       matching_skills = EXCLUDED.matching_skills,
       recommended = EXCLUDED.recommended,
       ai_reasoning = EXCLUDED.ai_reasoning,
       updated_at = NOW()
     RETURNING *`,
    [
      userId, resumeId, jobId, matchData.matchScore,
      JSON.stringify(matchData.missingSkills || []),
      JSON.stringify(matchData.matchingSkills || []),
      matchData.recommended,
      matchData.reasoning,
    ]
  );
  return result.rows[0];
};

const buildJobsQuery = (filters = {}) => {
  let jobsQuery = 'SELECT * FROM jobs WHERE is_active = true';
  const params = [];

  if (filters.jobIds?.length) {
    params.push(filters.jobIds);
    jobsQuery += ` AND id = ANY($${params.length})`;
    return { jobsQuery, params };
  }

  if (filters.search) {
    params.push(`%${filters.search}%`);
    jobsQuery += ` AND (title ILIKE $${params.length} OR company ILIKE $${params.length} OR description ILIKE $${params.length})`;
  }

  if (filters.location) {
    const normalized = normalizeLocation(filters.location);
    params.push(`%${normalized}%`);
    jobsQuery += ` AND (location ILIKE $${params.length} OR description ILIKE $${params.length})`;
  }

  if (filters.source) {
    params.push(filters.source);
    jobsQuery += ` AND source = $${params.length}`;
  }

  if (!filters.search && !filters.location && !filters.source) {
    jobsQuery += ` AND created_at >= NOW() - INTERVAL '7 days'`;
  }

  jobsQuery += ' ORDER BY created_at DESC LIMIT 100';
  return { jobsQuery, params };
};

const matchUserWithJobs = async (userId, filters = {}) => {
  const resumeResult = await db.query(
    `SELECT r.*, array_agg(rs.skill_name) as skills
     FROM resumes r
     LEFT JOIN resume_skills rs ON rs.resume_id = r.id
     WHERE r.user_id = $1 AND r.is_primary = true
     GROUP BY r.id
     LIMIT 1`,
    [userId]
  );

  if (resumeResult.rows.length === 0) return [];

  const resume = resumeResult.rows[0];
  const resumeAnalysis = resume.ai_analysis || {
    skills: resume.skills?.filter(Boolean) || [],
    experienceYears: resume.experience_years || 0,
    jobTitles: resume.job_titles || [],
  };

  const { jobsQuery, params } = buildJobsQuery(filters);
  const jobsResult = await db.query(jobsQuery, params);
  const matches = [];

  for (const job of jobsResult.rows) {
    const matchData = await openaiService.calculateJobMatch(resumeAnalysis, job, userId);
    const match = await createMatch(userId, resume.id, job.id, matchData);
    matches.push({ match, job, matchData });
  }

  return matches;
};

const matchAllActiveUsers = async (filters = {}) => {
  const usersResult = await db.query(
    `SELECT u.id FROM users u
     INNER JOIN resumes r ON r.user_id = u.id AND r.is_primary = true
     WHERE u.is_active = true`
  );

  const allMatches = [];
  for (const user of usersResult.rows) {
    const matches = await matchUserWithJobs(user.id, filters);
    allMatches.push(...matches);
  }

  return allMatches;
};

const getUserMatches = async (userId, filters = {}) => {
  let query = `
    SELECT jm.*, j.title, j.company, j.location, j.salary, j.apply_url, j.remote_type, j.source
    FROM job_matches jm
    INNER JOIN jobs j ON j.id = jm.job_id
    WHERE jm.user_id = $1`;
  const params = [userId];

  if (filters.minScore) {
    params.push(filters.minScore);
    query += ` AND jm.match_score >= $${params.length}`;
  }

  if (filters.remoteType) {
    params.push(filters.remoteType);
    query += ` AND j.remote_type = $${params.length}`;
  }

  if (filters.salaryMin) {
    params.push(filters.salaryMin);
    query += ` AND j.salary_min >= $${params.length}`;
  }

  if (filters.location) {
    const normalized = normalizeLocation(filters.location);
    params.push(`%${normalized}%`);
    query += ` AND (j.location ILIKE $${params.length} OR j.description ILIKE $${params.length})`;
  }

  if (filters.source) {
    params.push(filters.source);
    query += ` AND j.source = $${params.length}`;
  }

  if (filters.search) {
    params.push(`%${filters.search}%`);
    query += ` AND (j.title ILIKE $${params.length} OR j.company ILIKE $${params.length} OR j.description ILIKE $${params.length})`;
  }

  if (filters.recommended) {
    query += ` AND jm.recommended = true`;
  }

  params.push(filters.limit || 50);
  query += ` ORDER BY jm.match_score DESC, jm.created_at DESC LIMIT $${params.length}`;

  const result = await db.query(query, params);
  return result.rows;
};

module.exports = { createMatch, matchUserWithJobs, matchAllActiveUsers, getUserMatches };
