export interface ApiResponse<T> {
  success: boolean;
  data: T;
}

export interface JobMatch {
  id: string;
  title: string;
  company: string;
  location?: string;
  salary?: string;
  apply_url: string;
  match_score: number;
  remote_type?: string;
  source?: string;
  recommended?: boolean;
  missing_skills?: string[];
  matching_skills?: string[];
}

export interface Resume {
  id: string;
  original_filename: string;
  file_type: string;
  file_size: number;
  is_primary: boolean;
  experience_years?: number;
  created_at: string;
  skills?: Array<{ skill_name: string; is_ai_generated?: boolean } | string>;
}

export interface AiAnalysis {
  skills: string[];
  experienceYears: number;
  experienceLevel?: string;
  jobTitles?: string[];
  careerCategories?: string[];
}

export interface UserAnalytics {
  total_matches: number;
  recommended_matches: number;
  avg_match_score: number;
  total_notifications: number;
  unread_notifications: number;
}

export interface DashboardData {
  today: {
    jobsScanned: number;
    jobsMatched: number;
    notificationsSent: number;
  };
  totals: {
    active_users: number;
    total_jobs: number;
    total_matches: number;
    total_notifications: number;
    total_resumes: number;
  };
  topSkills: Array<{ skill_name: string; count: number }>;
  matchTrends: Array<{ date: string; matches: number; avg_score: number }>;
}

export interface AdminUser {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: string;
  is_active: boolean;
}

export interface WorkflowLog {
  id: string;
  workflow_name: string;
  status: string;
  jobs_fetched: number;
  jobs_stored: number;
  matches_created: number;
  notifications_sent: number;
  execution_time_ms: number;
  created_at: string;
}

export interface ApiUsage {
  service: string;
  calls: number;
  total_tokens: number;
  total_cost: number;
  date: string;
}

export interface UserPreferences {
  desired_job_titles?: string[];
  preferred_countries?: string[];
  remote_only?: boolean;
  salary_min?: number;
  salary_max?: number;
  min_match_score?: number;
  notification_frequency?: string;
  email_notifications?: boolean;
  telegram_notifications?: boolean;
  linkedin_search_urls?: string[];
  indeed_search_urls?: string[];
}
