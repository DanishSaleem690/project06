import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { ApiResponse, JobMatch, UserAnalytics } from '../../core/models';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="space-y-6">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p class="text-gray-600">Your job matching overview</p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="card">
          <p class="text-sm text-gray-500">Total Matches</p>
          <p class="text-3xl font-bold text-gray-900">{{ analytics?.total_matches || 0 }}</p>
        </div>
        <div class="card">
          <p class="text-sm text-gray-500">Recommended</p>
          <p class="text-3xl font-bold text-green-600">{{ analytics?.recommended_matches || 0 }}</p>
        </div>
        <div class="card">
          <p class="text-sm text-gray-500">Avg Match Score</p>
          <p class="text-3xl font-bold text-primary-600">{{ analytics?.avg_match_score | number:'1.0-0' }}%</p>
        </div>
        <div class="card">
          <p class="text-sm text-gray-500">Unread Notifications</p>
          <p class="text-3xl font-bold text-orange-600">{{ analytics?.unread_notifications || 0 }}</p>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div class="card">
          <div class="flex justify-between items-center mb-4">
            <h2 class="text-lg font-semibold">Top Job Matches</h2>
            <a routerLink="/jobs" class="text-primary-600 text-sm hover:underline">View all</a>
          </div>
          @if (matches.length === 0) {
            <p class="text-gray-500 text-sm">No matches yet. Upload your resume to get started.</p>
          }
          @for (match of matches; track match.id) {
            <div class="flex items-center justify-between py-3 border-b border-gray-100 last:border-0">
              <div>
                <p class="font-medium text-gray-900">{{ match.title }}</p>
                <p class="text-sm text-gray-500">{{ match.company }} · {{ match.location }}</p>
              </div>
              <span class="badge-success">{{ match.match_score }}%</span>
            </div>
          }
        </div>

        <div class="card">
          <h2 class="text-lg font-semibold mb-4">Quick Actions</h2>
          <div class="space-y-3">
            <a routerLink="/resumes" class="block p-4 bg-primary-50 rounded-lg hover:bg-primary-100 transition">
              <p class="font-medium text-primary-900">Upload Resume</p>
              <p class="text-sm text-primary-700">Upload or update your resume for AI analysis</p>
            </a>
            <a routerLink="/preferences" class="block p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition">
              <p class="font-medium text-gray-900">Set Preferences</p>
              <p class="text-sm text-gray-600">Configure job titles, salary, and notifications</p>
            </a>
            <button (click)="triggerMatching()" class="w-full text-left p-4 bg-green-50 rounded-lg hover:bg-green-100 transition" [disabled]="matching">
              <p class="font-medium text-green-900">{{ matching ? 'Matching...' : 'Run Job Matching' }}</p>
              <p class="text-sm text-green-700">Find new jobs matching your profile</p>
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class DashboardComponent implements OnInit {
  analytics: UserAnalytics | null = null;
  matches: JobMatch[] = [];
  matching = false;

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.api.get<ApiResponse<UserAnalytics>>('/analytics/user')
      .subscribe((res) => (this.analytics = res.data));
    this.api.get<ApiResponse<JobMatch[]>>('/jobs/matches', { limit: '5', recommended: 'true' })
      .subscribe((res) => (this.matches = res.data));
  }

  triggerMatching(): void {
    this.matching = true;
    this.api.post('/jobs/match', {}).subscribe({
      next: () => {
        this.ngOnInit();
        this.matching = false;
      },
      error: () => (this.matching = false),
    });
  }
}
