import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { ApiResponse, DashboardData, AdminUser, WorkflowLog, ApiUsage } from '../../core/models';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="space-y-6">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Admin Panel</h1>
        <p class="text-gray-600">Platform management and monitoring</p>
      </div>

      @if (dashboard) {
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div class="card">
            <p class="text-sm text-gray-500">Jobs Scanned Today</p>
            <p class="text-2xl font-bold">{{ dashboard.today.jobsScanned }}</p>
          </div>
          <div class="card">
            <p class="text-sm text-gray-500">Matches Today</p>
            <p class="text-2xl font-bold text-green-600">{{ dashboard.today.jobsMatched }}</p>
          </div>
          <div class="card">
            <p class="text-sm text-gray-500">Notifications Sent</p>
            <p class="text-2xl font-bold text-blue-600">{{ dashboard.today.notificationsSent }}</p>
          </div>
          <div class="card">
            <p class="text-sm text-gray-500">Active Users</p>
            <p class="text-2xl font-bold">{{ dashboard.totals.active_users }}</p>
          </div>
        </div>
      }

      <div class="flex gap-2 border-b border-gray-200">
        @for (tab of tabs; track tab.id) {
          <button (click)="activeTab = tab.id"
            [class]="activeTab === tab.id ? 'border-b-2 border-primary-600 text-primary-600' : 'text-gray-600'"
            class="px-4 py-2 text-sm font-medium">
            {{ tab.label }}
          </button>
        }
      </div>

      @if (activeTab === 'users') {
        <div class="card overflow-x-auto">
          <table class="w-full text-sm">
            <thead><tr class="text-left text-gray-500 border-b">
              <th class="pb-2">Email</th><th class="pb-2">Name</th><th class="pb-2">Role</th><th class="pb-2">Status</th><th class="pb-2">Actions</th>
            </tr></thead>
            <tbody>
              @for (user of users; track user.id) {
                <tr class="border-b border-gray-50">
                  <td class="py-2">{{ user.email }}</td>
                  <td>{{ user.first_name }} {{ user.last_name }}</td>
                  <td><span class="badge-info">{{ user.role }}</span></td>
                  <td><span [class]="user.is_active ? 'badge-success' : 'badge bg-red-100 text-red-700'">{{ user.is_active ? 'Active' : 'Inactive' }}</span></td>
                  <td><button (click)="toggleUser(user.id)" class="text-primary-600 text-xs hover:underline">Toggle</button></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      @if (activeTab === 'workflows') {
        <div class="card overflow-x-auto">
          <table class="w-full text-sm">
            <thead><tr class="text-left text-gray-500 border-b">
              <th class="pb-2">Workflow</th><th class="pb-2">Status</th><th class="pb-2">Jobs</th><th class="pb-2">Matches</th><th class="pb-2">Notifications</th><th class="pb-2">Time</th><th class="pb-2">Date</th>
            </tr></thead>
            <tbody>
              @for (log of workflowLogs; track log.id) {
                <tr class="border-b border-gray-50">
                  <td class="py-2">{{ log.workflow_name }}</td>
                  <td><span [class]="log.status === 'completed' ? 'badge-success' : 'badge bg-red-100 text-red-700'">{{ log.status }}</span></td>
                  <td>{{ log.jobs_fetched }}/{{ log.jobs_stored }}</td>
                  <td>{{ log.matches_created }}</td>
                  <td>{{ log.notifications_sent }}</td>
                  <td>{{ log.execution_time_ms }}ms</td>
                  <td>{{ log.created_at | date:'short' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      @if (activeTab === 'api-usage') {
        <div class="card overflow-x-auto">
          <table class="w-full text-sm">
            <thead><tr class="text-left text-gray-500 border-b">
              <th class="pb-2">Service</th><th class="pb-2">Calls</th><th class="pb-2">Tokens</th><th class="pb-2">Cost</th><th class="pb-2">Date</th>
            </tr></thead>
            <tbody>
              @for (usage of apiUsage; track usage.service + usage.date) {
                <tr class="border-b border-gray-50">
                  <td class="py-2">{{ usage.service }}</td>
                  <td>{{ usage.calls }}</td>
                  <td>{{ usage.total_tokens }}</td>
                  <td>\${{ usage.total_cost | number:'1.4-4' }}</td>
                  <td>{{ usage.date | date:'mediumDate' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      @if (activeTab === 'skills' && dashboard) {
        <div class="card">
          <h3 class="font-semibold mb-4">Top Skills</h3>
          <div class="space-y-2">
            @for (skill of dashboard.topSkills; track skill.skill_name) {
              <div class="flex justify-between items-center">
                <span>{{ skill.skill_name }}</span>
                <div class="flex items-center gap-2">
                  <div class="w-32 bg-gray-200 rounded-full h-2">
                    <div class="bg-primary-600 h-2 rounded-full" [style.width.%]="(skill.count / dashboard.topSkills[0].count) * 100"></div>
                  </div>
                  <span class="text-sm text-gray-500 w-8">{{ skill.count }}</span>
                </div>
              </div>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class AdminComponent implements OnInit {
  activeTab = 'users';
  tabs = [
    { id: 'users', label: 'Users' },
    { id: 'workflows', label: 'Workflows' },
    { id: 'api-usage', label: 'API Usage' },
    { id: 'skills', label: 'Top Skills' },
  ];
  dashboard: DashboardData | null = null;
  users: AdminUser[] = [];
  workflowLogs: WorkflowLog[] = [];
  apiUsage: ApiUsage[] = [];

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.api.get<ApiResponse<DashboardData>>('/analytics/dashboard')
      .subscribe((res) => (this.dashboard = res.data));
    this.api.get<ApiResponse<AdminUser[]>>('/admin/users')
      .subscribe((res) => (this.users = res.data));
    this.api.get<ApiResponse<WorkflowLog[]>>('/admin/workflows')
      .subscribe((res) => (this.workflowLogs = res.data));
    this.api.get<ApiResponse<ApiUsage[]>>('/admin/api-usage')
      .subscribe((res) => (this.apiUsage = res.data));
  }

  toggleUser(id: string): void {
    this.api.put(`/admin/users/${id}/toggle`, {}).subscribe(() => {
      this.api.get<ApiResponse<AdminUser[]>>('/admin/users')
        .subscribe((res) => (this.users = res.data));
    });
  }
}
