import { Component, OnInit, OnDestroy } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../core/services/auth.service';
import { SocketService } from '../../core/services/socket.service';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="min-h-screen bg-gray-50">
      <nav class="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div class="flex justify-between h-16">
            <div class="flex items-center gap-8">
              <a routerLink="/dashboard" class="text-xl font-bold text-primary-600">JobMatch AI</a>
              <div class="hidden md:flex gap-1">
                <a routerLink="/dashboard" routerLinkActive="bg-primary-50 text-primary-700"
                   class="px-3 py-2 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100">Dashboard</a>
                <a routerLink="/notifications" routerLinkActive="bg-primary-50 text-primary-700"
                   class="px-3 py-2 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100 relative">
                  Notifications
                  @if (unreadCount > 0) {
                    <span class="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">{{ unreadCount }}</span>
                  }
                </a>
                <a routerLink="/resumes" routerLinkActive="bg-primary-50 text-primary-700"
                   class="px-3 py-2 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100">Resumes</a>
                <a routerLink="/jobs" routerLinkActive="bg-primary-50 text-primary-700"
                   class="px-3 py-2 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100">Job Matches</a>
                <a routerLink="/preferences" routerLinkActive="bg-primary-50 text-primary-700"
                   class="px-3 py-2 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100">Preferences</a>
                @if (auth.isAdmin()) {
                  <a routerLink="/admin" routerLinkActive="bg-primary-50 text-primary-700"
                     class="px-3 py-2 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100">Admin</a>
                }
              </div>
            </div>
            <div class="flex items-center gap-4">
              <span class="text-sm text-gray-600">{{ auth.currentUser()?.firstName }} {{ auth.currentUser()?.lastName }}</span>
              <button (click)="auth.logout()" class="btn-secondary text-sm">Logout</button>
            </div>
          </div>
        </div>
      </nav>
      <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <router-outlet />
      </main>
    </div>
  `,
})
export class LayoutComponent implements OnInit, OnDestroy {
  unreadCount = 0;

  constructor(
    public auth: AuthService,
    private socket: SocketService,
    private api: ApiService,
  ) {}

  ngOnInit(): void {
    this.socket.connect();
    this.loadUnreadCount();
    this.socket.notification$.subscribe(() => this.loadUnreadCount());
  }

  ngOnDestroy(): void {
    this.socket.disconnect();
  }

  private loadUnreadCount(): void {
    this.api.get<{ success: boolean; data: { count: number } }>('/notifications/unread-count')
      .subscribe((res) => (this.unreadCount = res.data.count));
  }
}
