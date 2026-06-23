const fs = require('fs');
const db = require('../config/database');
const resumeParser = require('../services/resumeParserService');
const openaiService = require('../services/openaiService');
const { asyncHandler, AppError } = require('../middleware/errorHandler');

exports.uploadResume = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError('No file uploaded.', 400);

  const fileType = resumeParser.getFileType(req.file.originalname);
  if (!fileType) throw new AppError('Invalid file type.', 400);

  const parsed = await resumeParser.parseResume(req.file.path, fileType);
  const aiAnalysis = await openaiService.analyzeResume(parsed.rawText, req.user.id);

  await db.query('UPDATE resumes SET is_primary = false WHERE user_id = $1', [req.user.id]);

  const result = await db.query(
    `INSERT INTO resumes (user_id, original_filename, file_path, file_type, file_size,
      parsed_name, parsed_email, parsed_phone, experience, education, certifications,
      job_titles, raw_text, ai_analysis, experience_years, career_categories, is_primary)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,true) RETURNING *`,
    [
      req.user.id, req.file.originalname, req.file.path, fileType, req.file.size,
      aiAnalysis.name || parsed.parsedName, aiAnalysis.email || parsed.parsedEmail,
      aiAnalysis.phone || parsed.parsedPhone,
      JSON.stringify(aiAnalysis.experience || parsed.experience),
      JSON.stringify(aiAnalysis.education || parsed.education),
      JSON.stringify(aiAnalysis.certifications || parsed.certifications),
      JSON.stringify(aiAnalysis.jobTitles || parsed.jobTitles),
      parsed.rawText, JSON.stringify(aiAnalysis),
      aiAnalysis.experienceYears || 0,
      JSON.stringify(aiAnalysis.careerCategories || []),
    ]
  );

  const resume = result.rows[0];
  const skills = aiAnalysis.skills || parsed.skills || [];

  for (const skill of skills) {
    await db.query(
      `INSERT INTO resume_skills (resume_id, skill_name, is_ai_generated)
       VALUES ($1, $2, true) ON CONFLICT (resume_id, skill_name) DO NOTHING`,
      [resume.id, skill]
    );
  }

  const skillsResult = await db.query('SELECT * FROM resume_skills WHERE resume_id = $1', [resume.id]);

  res.status(201).json({
    success: true,
    data: {
      resume,
      skills: skillsResult.rows,
      aiAnalysis: {
        skills: aiAnalysis.skills,
        experienceYears: aiAnalysis.experienceYears,
        jobTitles: aiAnalysis.jobTitles,
        careerCategories: aiAnalysis.careerCategories,
        experienceLevel: aiAnalysis.experienceLevel,
      },
    },
  });
});

exports.getResumes = asyncHandler(async (req, res) => {
  const result = await db.query(
    `SELECT r.*, array_agg(json_build_object('id', rs.id, 'skill_name', rs.skill_name, 'is_ai_generated', rs.is_ai_generated)) as skills
     FROM resumes r
     LEFT JOIN resume_skills rs ON rs.resume_id = r.id
     WHERE r.user_id = $1
     GROUP BY r.id ORDER BY r.is_primary DESC, r.created_at DESC`,
    [req.user.id]
  );
  res.json({ success: true, data: result.rows });
});

exports.getResume = asyncHandler(async (req, res) => {
  const result = await db.query(
    `SELECT r.*, array_agg(json_build_object('id', rs.id, 'skill_name', rs.skill_name)) as skills
     FROM resumes r LEFT JOIN resume_skills rs ON rs.resume_id = r.id
     WHERE r.id = $1 AND r.user_id = $2 GROUP BY r.id`,
    [req.params.id, req.user.id]
  );
  if (result.rows.length === 0) throw new AppError('Resume not found.', 404);
  res.json({ success: true, data: result.rows[0] });
});

exports.setPrimary = asyncHandler(async (req, res) => {
  await db.query('UPDATE resumes SET is_primary = false WHERE user_id = $1', [req.user.id]);
  const result = await db.query(
    'UPDATE resumes SET is_primary = true WHERE id = $1 AND user_id = $2 RETURNING *',
    [req.params.id, req.user.id]
  );
  if (result.rows.length === 0) throw new AppError('Resume not found.', 404);
  res.json({ success: true, data: result.rows[0] });
});

exports.deleteResume = asyncHandler(async (req, res) => {
  const result = await db.query(
    'SELECT file_path FROM resumes WHERE id = $1 AND user_id = $2',
    [req.params.id, req.user.id]
  );
  if (result.rows.length === 0) throw new AppError('Resume not found.', 404);

  if (fs.existsSync(result.rows[0].file_path)) {
    fs.unlinkSync(result.rows[0].file_path);
  }

  await db.query('DELETE FROM resumes WHERE id = $1', [req.params.id]);
  res.json({ success: true, message: 'Resume deleted.' });
});

exports.reanalyze = asyncHandler(async (req, res) => {
  const result = await db.query(
    'SELECT * FROM resumes WHERE id = $1 AND user_id = $2',
    [req.params.id, req.user.id]
  );
  if (result.rows.length === 0) throw new AppError('Resume not found.', 404);

  const resume = result.rows[0];
  const aiAnalysis = await openaiService.analyzeResume(resume.raw_text, req.user.id);

  await db.query(
    `UPDATE resumes SET ai_analysis = $1, experience_years = $2, career_categories = $3,
     job_titles = $4, updated_at = NOW() WHERE id = $5`,
    [
      JSON.stringify(aiAnalysis), aiAnalysis.experienceYears,
      JSON.stringify(aiAnalysis.careerCategories || []),
      JSON.stringify(aiAnalysis.jobTitles || []), resume.id,
    ]
  );

  await db.query('DELETE FROM resume_skills WHERE resume_id = $1 AND is_ai_generated = true', [resume.id]);
  for (const skill of (aiAnalysis.skills || [])) {
    await db.query(
      'INSERT INTO resume_skills (resume_id, skill_name, is_ai_generated) VALUES ($1, $2, true) ON CONFLICT DO NOTHING',
      [resume.id, skill]
    );
  }

  res.json({ success: true, data: aiAnalysis });
});
