import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { ApiResponse, JobMatch } from '../../core/models';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold text-gray-900">Notification Center</h1>
          <p class="text-gray-600">Job matches and alerts</p>
        </div>
        <button (click)="markAllRead()" class="btn-secondary text-sm">Mark all read</button>
      </div>

      <div class="flex gap-3 flex-wrap">
        <select [(ngModel)]="filterRemote" (ngModelChange)="loadMatches()" class="input-field w-auto">
          <option value="">All Work Types</option>
          <option value="remote">Remote</option>
          <option value="hybrid">Hybrid</option>
          <option value="onsite">Onsite</option>
        </select>
        <select [(ngModel)]="filterMinScore" (ngModelChange)="loadMatches()" class="input-field w-auto">
          <option value="0">All Scores</option>
          <option value="75">75%+</option>
          <option value="85">85%+</option>
          <option value="90">90%+</option>
        </select>
      </div>

      <div class="space-y-4">
        @for (match of matches; track match.id) {
          <div class="card hover:shadow-md transition" [class.border-l-4]="match.recommended" [class.border-l-green-500]="match.recommended">
            <div class="flex justify-between items-start">
              <div class="flex-1">
                <div class="flex items-center gap-3 mb-2">
                  <h3 class="text-lg font-semibold text-gray-900">{{ match.title }}</h3>
                  <span [class]="match.match_score >= 85 ? 'badge-success' : match.match_score >= 75 ? 'badge-warning' : 'badge-info'">
                    {{ match.match_score }}% Match
                  </span>
                  @if (match.remote_type) {
                    <span class="badge bg-gray-100 text-gray-700">{{ match.remote_type }}</span>
                  }
                </div>
                <p class="text-gray-600">{{ match.company }} · {{ match.location || 'Location N/A' }}</p>
                @if (match.salary) {
                  <p class="text-sm text-gray-500 mt-1">{{ match.salary }}</p>
                }
                @if (match.missing_skills?.length) {
                  <div class="mt-2 flex flex-wrap gap-1">
                    <span class="text-xs text-gray-500">Missing:</span>
                    @for (skill of match.missing_skills; track skill) {
                      <span class="badge bg-red-50 text-red-700">{{ skill }}</span>
                    }
                  </div>
                }
              </div>
              <a [href]="match.apply_url" target="_blank" class="btn-primary text-sm ml-4 whitespace-nowrap">Apply Now</a>
            </div>
          </div>
        } @empty {
          <div class="card text-center py-12">
            <p class="text-gray-500">No job matches found. Upload your resume and set preferences to get started.</p>
          </div>
        }
      </div>
    </div>
  `,
})
export class NotificationsComponent implements OnInit {
  matches: JobMatch[] = [];
  filterRemote = '';
  filterMinScore = '75';

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.loadMatches();
  }

  loadMatches(): void {
    const params: Record<string, string> = { recommended: 'true' };
    if (this.filterRemote) params['remoteType'] = this.filterRemote;
    if (+this.filterMinScore > 0) params['minScore'] = this.filterMinScore;
    this.api.get<ApiResponse<JobMatch[]>>('/jobs/matches', params)
      .subscribe((res) => (this.matches = res.data));
  }

  markAllRead(): void {
    this.api.put('/notifications/read-all', {}).subscribe(() => this.loadMatches());
  }
}
