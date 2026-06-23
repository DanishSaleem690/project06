import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-600 to-primary-800 px-4">
      <div class="card w-full max-w-md">
        <h1 class="text-2xl font-bold text-gray-900 mb-2">Reset password</h1>
        <p class="text-gray-600 mb-6">Enter your email to receive a reset link</p>
        @if (message) {
          <div class="bg-green-50 text-green-700 p-3 rounded-lg mb-4 text-sm">{{ message }}</div>
        }
        @if (error) {
          <div class="bg-red-50 text-red-700 p-3 rounded-lg mb-4 text-sm">{{ error }}</div>
        }
        <form (ngSubmit)="onSubmit()" class="space-y-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input type="email" [(ngModel)]="email" name="email" class="input-field" required />
          </div>
          <button type="submit" class="btn-primary w-full" [disabled]="loading">
            {{ loading ? 'Sending...' : 'Send Reset Link' }}
          </button>
        </form>
        <div class="mt-4 text-center text-sm">
          <a routerLink="/login" class="text-primary-600 hover:underline">Back to login</a>
        </div>
      </div>
    </div>
  `,
})
export class ForgotPasswordComponent {
  email = '';
  loading = false;
  message = '';
  error = '';

  constructor(private auth: AuthService) {}

  onSubmit(): void {
    this.loading = true;
    this.message = '';
    this.error = '';
    this.auth.forgotPassword(this.email).subscribe({
      next: () => {
        this.message = 'If the email exists, a reset link will be sent.';
        this.loading = false;
      },
      error: (err) => {
        this.error = err.error?.message || 'Request failed';
        this.loading = false;
      },
    });
  }
}
