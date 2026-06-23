import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { ApiResponse, JobMatch } from '../../core/models';

@Component({
  selector: 'app-jobs',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold text-gray-900">Job Matches</h1>
          <p class="text-gray-600">AI-matched jobs based on your resume</p>
        </div>
        <button (click)="fetchJobs()" class="btn-primary" [disabled]="fetching || !search.trim()">
          {{ fetching ? 'Fetching...' : 'Fetch New Jobs' }}
        </button>
      </div>

      @if (fetchMessage) {
        <div class="p-3 rounded-lg text-sm" [class]="fetchMessageIsWarning ? 'bg-amber-50 text-amber-900 border border-amber-200' : 'bg-blue-50 text-blue-800'">{{ fetchMessage }}</div>
      }

      <div class="flex gap-3 flex-wrap">
        <input [(ngModel)]="search" (ngModelChange)="onSearchChange()" placeholder="Job title or keyword..." class="input-field w-56" required />
        <input [(ngModel)]="location" (ngModelChange)="onSearchChange()" placeholder="Location (e.g. London, Remote)" class="input-field w-56" />
        <select [(ngModel)]="filterSource" (ngModelChange)="loadMatches()" class="input-field w-auto">
          <option value="">All Platforms</option>
          <option value="linkedin">LinkedIn</option>
          <option value="indeed">Indeed</option>
          <option value="adzuna">Adzuna</option>
          <option value="careerjet">Careerjet</option>
          <option value="rozee">Rozee.pk</option>
          <option value="remotive">Remotive</option>
          <option value="arbeitnow">Arbeitnow</option>
          <option value="jsearch">JSearch</option>
        </select>
        <select [(ngModel)]="filterRemote" (ngModelChange)="loadMatches()" class="input-field w-auto">
          <option value="">All Types</option>
          <option value="remote">Remote</option>
          <option value="hybrid">Hybrid</option>
          <option value="onsite">Onsite</option>
        </select>
        <input type="number" [(ngModel)]="filterSalaryMin" (ngModelChange)="loadMatches()" placeholder="Min salary" class="input-field w-32" />
        <select [(ngModel)]="filterMinScore" (ngModelChange)="loadMatches()" class="input-field w-auto">
          <option value="0">All Scores</option>
          <option value="50">50%+</option>
          <option value="75">75%+</option>
          <option value="90">90%+</option>
        </select>
      </div>

      <div class="space-y-4">
        @for (match of matches; track match.id) {
          <div class="card">
            <div class="flex justify-between items-start gap-4">
              <div class="flex-1">
                <div class="flex items-center gap-2 mb-1">
                  <h3 class="text-lg font-semibold">{{ match.title }}</h3>
                  <span [class]="getScoreClass(match.match_score)">{{ match.match_score }}%</span>
                </div>
                <p class="text-gray-600">{{ match.company }} · {{ match.location }}</p>
                @if (match.salary) { <p class="text-sm text-green-700 mt-1">{{ match.salary }}</p> }
                <div class="mt-2 flex gap-2">
                  <span [class]="getSourceClass(match.source)">{{ match.source }}</span>
                  @if (match.remote_type) {
                    <span class="badge bg-blue-50 text-blue-700">{{ match.remote_type }}</span>
                  }
                </div>
                @if (match.matching_skills?.length) {
                  <div class="mt-2 flex flex-wrap gap-1">
                    @for (skill of match.matching_skills; track skill) {
                      <span class="badge-success">{{ skill }}</span>
                    }
                  </div>
                }
              </div>
              <a [href]="match.apply_url" target="_blank" class="btn-primary text-sm shrink-0">Apply</a>
            </div>
          </div>
        } @empty {
          <div class="card text-center py-12 text-gray-500 space-y-3">
            <p class="text-lg font-medium text-gray-700">No job matches found</p>
            @if (filterSource) {
              <p class="text-sm">No <strong>{{ filterSource }}</strong> jobs matched yet for this search.</p>
            }
            <p class="text-sm">Enter <strong>job title</strong> + <strong>location</strong>, then click <strong>Fetch New Jobs</strong> first.</p>
            <p class="text-xs text-gray-400">Tip: Check location spelling (e.g. Islamabad, not islamabd).</p>
          </div>
        }
      </div>
    </div>
  `,
})
export class JobsComponent implements OnInit {
  matches: JobMatch[] = [];
  search = '';
  location = '';
  filterSource = '';
  filterRemote = '';
  filterSalaryMin: number | null = null;
  filterMinScore = '0';
  fetching = false;
  fetchMessage = '';
  fetchMessageIsWarning = false;
  hasSearched = false;

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    // Do not load matches on page open — wait for user to enter job details
  }

  loadMatches(): void {
    if (!this.hasSearched && !this.search.trim()) {
      this.matches = [];
      return;
    }

    const params: Record<string, string> = {};
    if (this.search) params['search'] = this.search;
    if (this.location) params['location'] = this.location;
    if (this.filterSource) params['source'] = this.filterSource;
    if (this.filterRemote) params['remoteType'] = this.filterRemote;
    if (this.filterSalaryMin) params['salaryMin'] = String(this.filterSalaryMin);
    if (+this.filterMinScore > 0) params['minScore'] = this.filterMinScore;
    this.api.get<ApiResponse<JobMatch[]>>('/jobs/matches', params)
      .subscribe((res) => (this.matches = res.data));
  }

  fetchJobs(): void {
    if (!this.search.trim()) {
      this.fetchMessage = 'Please enter a job title or keyword before fetching.';
      return;
    }

    this.fetching = true;
    this.fetchMessage = '';
    this.fetchMessageIsWarning = false;
    this.hasSearched = true;
    this.api.post<{ success: boolean; data: { stats: { fetched: number; stored: number; jobIds?: string[]; bySource?: Record<string, number>; warnings?: string[] }; normalizedLocation?: string; usedAlternativePlatforms?: boolean } }>(
      '/jobs/fetch',
      {
        query: this.search.trim(),
        location: this.location.trim(),
        sources: ['adzuna', 'jsearch', 'linkedin', 'indeed', 'remotive', 'arbeitnow', 'careerjet'],
      }
    ).subscribe({
      next: (res) => {
        const { stats, normalizedLocation } = res.data;
        if (normalizedLocation && normalizedLocation !== this.location.trim()) {
          this.location = normalizedLocation;
        }
        if (stats.fetched === 0) {
          const warns = res.data.stats.warnings?.join(' ') || '';
          this.fetchMessageIsWarning = true;
          this.fetchMessage = `No jobs found for "${this.search}" in ${this.location || 'your location'}. ${warns} Try "remote" as location for worldwide jobs.`;
          this.fetching = false;
          return;
        }
        const breakdown = stats.bySource
          ? Object.entries(stats.bySource).map(([k, v]) => `${k}: ${v}`).join(', ')
          : '';
        const warnText = stats.warnings?.length ? ` ${stats.warnings.join(' ')}` : '';
        const regionNote = res.data.usedAlternativePlatforms
          ? ' (Adzuna unavailable for this region — used LinkedIn, Indeed, Careerjet & remote boards.)'
          : '';
        this.fetchMessageIsWarning = Boolean(stats.warnings?.length);
        this.fetchMessage = `Found ${stats.fetched} job(s) (${breakdown}).${regionNote} Running AI matching...${warnText}`;

        this.api.post('/jobs/match', {
          jobIds: stats.jobIds,
          search: this.search.trim(),
          location: this.location.trim(),
          source: this.filterSource || undefined,
        }).subscribe({
          next: () => {
            this.loadMatches();
            this.fetching = false;
          },
          error: () => (this.fetching = false),
        });
      },
      error: () => (this.fetching = false),
    });
  }

  getScoreClass(score: number): string {
    if (score >= 85) return 'badge-success';
    if (score >= 75) return 'badge-warning';
    return 'badge-info';
  }

  getSourceClass(source?: string): string {
    const map: Record<string, string> = {
      linkedin: 'badge bg-blue-100 text-blue-800',
      indeed: 'badge bg-indigo-100 text-indigo-800',
      adzuna: 'badge bg-green-100 text-green-800',
      careerjet: 'badge bg-orange-100 text-orange-800',
      rozee: 'badge bg-teal-100 text-teal-800',
      mustakbil: 'badge bg-teal-100 text-teal-800',
      bayt: 'badge bg-yellow-100 text-yellow-800',
      remotive: 'badge bg-purple-100 text-purple-800',
      arbeitnow: 'badge bg-pink-100 text-pink-800',
      jsearch: 'badge bg-gray-100 text-gray-700',
    };
    return map[source || ''] || 'badge bg-gray-100 text-gray-600';
  }

  onSearchChange(): void {
    if (!this.search.trim()) {
      this.hasSearched = false;
      this.matches = [];
      this.fetchMessage = '';
      return;
    }
    if (this.hasSearched) {
      this.loadMatches();
    }
  }
}
