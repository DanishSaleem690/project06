import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { ApiResponse, UserPreferences } from '../../core/models';

@Component({
  selector: 'app-preferences',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="space-y-6 max-w-2xl">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Preferences</h1>
        <p class="text-gray-600">Configure your job search and notification settings</p>
      </div>

      @if (saved) {
        <div class="bg-green-50 text-green-700 p-3 rounded-lg text-sm">Preferences saved successfully!</div>
      }

      <form (ngSubmit)="save()" class="card space-y-6">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Desired Job Titles (comma-separated)</label>
          <input [(ngModel)]="jobTitles" name="jobTitles" class="input-field" placeholder="Full Stack Developer, Software Engineer" />
        </div>

        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Preferred Countries (comma-separated)</label>
          <input [(ngModel)]="countries" name="countries" class="input-field" placeholder="United States, United Kingdom" />
        </div>

        <div class="flex items-center gap-3">
          <input type="checkbox" [(ngModel)]="remoteOnly" name="remoteOnly" id="remoteOnly" class="rounded" />
          <label for="remoteOnly" class="text-sm text-gray-700">Remote only</label>
        </div>

        <div class="grid grid-cols-2 gap-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Min Salary (USD)</label>
            <input type="number" [(ngModel)]="salaryMin" name="salaryMin" class="input-field" />
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Max Salary (USD)</label>
            <input type="number" [(ngModel)]="salaryMax" name="salaryMax" class="input-field" />
          </div>
        </div>

        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Minimum Match Score (%)</label>
          <input type="range" [(ngModel)]="minMatchScore" name="minMatchScore" min="50" max="100" class="w-full" />
          <span class="text-sm text-gray-600">{{ minMatchScore }}%</span>
        </div>

        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Notification Frequency</label>
          <select [(ngModel)]="notificationFrequency" name="notificationFrequency" class="input-field">
            <option value="instant">Instant</option>
            <option value="hourly">Hourly</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
          </select>
        </div>

        <div class="space-y-3">
          <div class="flex items-center gap-3">
            <input type="checkbox" [(ngModel)]="emailNotifications" name="emailNotifications" id="emailNotif" class="rounded" />
            <label for="emailNotif" class="text-sm text-gray-700">Email notifications</label>
          </div>
          <div class="flex items-center gap-3">
            <input type="checkbox" [(ngModel)]="telegramNotifications" name="telegramNotifications" id="telegramNotif" class="rounded" />
            <label for="telegramNotif" class="text-sm text-gray-700">Telegram notifications</label>
          </div>
        </div>

        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">LinkedIn Search URLs (one per line)</label>
          <textarea [(ngModel)]="linkedinUrls" name="linkedinUrls" rows="3" class="input-field" placeholder="https://linkedin.com/jobs/search?keywords=angular"></textarea>
        </div>

        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Indeed Search URLs (one per line)</label>
          <textarea [(ngModel)]="indeedUrls" name="indeedUrls" rows="3" class="input-field" placeholder="https://indeed.com/jobs?q=developer"></textarea>
        </div>

        <button type="submit" class="btn-primary" [disabled]="saving">
          {{ saving ? 'Saving...' : 'Save Preferences' }}
        </button>
      </form>
    </div>
  `,
})
export class PreferencesComponent implements OnInit {
  jobTitles = '';
  countries = '';
  remoteOnly = false;
  salaryMin: number | null = null;
  salaryMax: number | null = null;
  minMatchScore = 75;
  notificationFrequency = 'instant';
  emailNotifications = true;
  telegramNotifications = false;
  linkedinUrls = '';
  indeedUrls = '';
  saving = false;
  saved = false;

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.api.get<ApiResponse<UserPreferences>>('/preferences').subscribe((res) => {
      const p = res.data;
      if (!p) return;
      this.jobTitles = (p.desired_job_titles || []).join(', ');
      this.countries = (p.preferred_countries || []).join(', ');
      this.remoteOnly = p.remote_only || false;
      this.salaryMin = p.salary_min ?? null;
      this.salaryMax = p.salary_max ?? null;
      this.minMatchScore = p.min_match_score || 75;
      this.notificationFrequency = p.notification_frequency || 'instant';
      this.emailNotifications = p.email_notifications ?? true;
      this.telegramNotifications = p.telegram_notifications || false;
      this.linkedinUrls = (p.linkedin_search_urls || []).join('\n');
      this.indeedUrls = (p.indeed_search_urls || []).join('\n');
    });
  }

  save(): void {
    this.saving = true;
    this.saved = false;
    const data = {
      desiredJobTitles: this.jobTitles.split(',').map((s) => s.trim()).filter(Boolean),
      preferredCountries: this.countries.split(',').map((s) => s.trim()).filter(Boolean),
      remoteOnly: this.remoteOnly,
      salaryMin: this.salaryMin,
      salaryMax: this.salaryMax,
      minMatchScore: this.minMatchScore,
      notificationFrequency: this.notificationFrequency,
      emailNotifications: this.emailNotifications,
      telegramNotifications: this.telegramNotifications,
      linkedinSearchUrls: this.linkedinUrls.split('\n').map((s) => s.trim()).filter(Boolean),
      indeedSearchUrls: this.indeedUrls.split('\n').map((s) => s.trim()).filter(Boolean),
    };
    this.api.put('/preferences', data).subscribe({
      next: () => { this.saving = false; this.saved = true; },
      error: () => (this.saving = false),
    });
  }
}
