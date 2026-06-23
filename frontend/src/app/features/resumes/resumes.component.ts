import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { ApiResponse, Resume, AiAnalysis } from '../../core/models';

@Component({
  selector: 'app-resumes',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold text-gray-900">My Resumes</h1>
          <p class="text-gray-600">Upload and manage your resumes</p>
        </div>
        <label class="btn-primary cursor-pointer">
          Upload Resume
          <input type="file" accept=".pdf,.docx" class="hidden" (change)="onFileSelected($event)" />
        </label>
      </div>

      @if (uploading) {
        <div class="card bg-primary-50 text-primary-700">Uploading and analyzing resume with AI...</div>
      }

      @if (uploadResult) {
        <div class="card border-l-4 border-l-green-500">
          <h3 class="font-semibold text-green-800 mb-2">AI Analysis Complete</h3>
          <div class="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div><span class="text-gray-500">Experience:</span> {{ uploadResult.experienceYears }} years</div>
            <div><span class="text-gray-500">Level:</span> {{ uploadResult.experienceLevel }}</div>
            <div class="col-span-2">
              <span class="text-gray-500">Skills:</span>
              @for (skill of uploadResult.skills; track skill) {
                <span class="badge-info ml-1">{{ skill }}</span>
              }
            </div>
          </div>
        </div>
      }

      <div class="grid gap-4">
        @for (resume of resumes; track resume.id) {
          <div class="card">
            <div class="flex justify-between items-start">
              <div>
                <div class="flex items-center gap-2">
                  <h3 class="font-semibold text-gray-900">{{ resume.original_filename }}</h3>
                  @if (resume.is_primary) {
                    <span class="badge-success">Primary</span>
                  }
                </div>
                <p class="text-sm text-gray-500 mt-1">
                  {{ resume.file_type | uppercase }} · {{ (resume.file_size / 1024) | number:'1.0-0' }} KB
                  · Uploaded {{ resume.created_at | date:'medium' }}
                </p>
                @if (resume.experience_years) {
                  <p class="text-sm text-gray-600 mt-2">{{ resume.experience_years }} years experience</p>
                }
                @if (resume.skills?.length) {
                  <div class="mt-2 flex flex-wrap gap-1">
                    @for (skill of (resume.skills || []).slice(0, 10); track $index) {
                      <span class="badge-info">{{ getSkillName(skill) }}</span>
                    }
                  </div>
                }
              </div>
              <div class="flex gap-2">
                @if (!resume.is_primary) {
                  <button (click)="setPrimary(resume.id)" class="btn-secondary text-sm">Set Primary</button>
                }
                <button (click)="reanalyze(resume.id)" class="btn-secondary text-sm">Re-analyze</button>
                <button (click)="deleteResume(resume.id)" class="btn-danger text-sm">Delete</button>
              </div>
            </div>
          </div>
        } @empty {
          <div class="card text-center py-12">
            <p class="text-gray-500 mb-4">No resumes uploaded yet</p>
            <label class="btn-primary cursor-pointer inline-block">
              Upload your first resume
              <input type="file" accept=".pdf,.docx" class="hidden" (change)="onFileSelected($event)" />
            </label>
          </div>
        }
      </div>
    </div>
  `,
})
export class ResumesComponent implements OnInit {
  resumes: Resume[] = [];
  uploading = false;
  uploadResult: AiAnalysis | null = null;

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.loadResumes();
  }

  loadResumes(): void {
    this.api.get<ApiResponse<Resume[]>>('/resumes')
      .subscribe((res) => (this.resumes = res.data));
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.uploading = true;
    this.uploadResult = null;
    this.api.upload<ApiResponse<{ aiAnalysis: AiAnalysis }>>('/resumes/upload', file).subscribe({
      next: (res) => {
        this.uploadResult = res.data.aiAnalysis;
        this.loadResumes();
        this.uploading = false;
      },
      error: () => (this.uploading = false),
    });
  }

  setPrimary(id: string): void {
    this.api.put(`/resumes/${id}/primary`, {}).subscribe(() => this.loadResumes());
  }

  reanalyze(id: string): void {
    this.api.post(`/resumes/${id}/reanalyze`, {}).subscribe(() => this.loadResumes());
  }

  deleteResume(id: string): void {
    if (confirm('Delete this resume?')) {
      this.api.delete(`/resumes/${id}`).subscribe(() => this.loadResumes());
    }
  }

  getSkillName(skill: { skill_name: string } | string): string {
    return typeof skill === 'string' ? skill : skill.skill_name;
  }
}
