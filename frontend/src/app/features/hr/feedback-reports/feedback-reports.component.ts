import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-feedback-reports',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="container">
      <h1>Feedback Reports</h1>
      <p>This component will be implemented in task 14.</p>
    </div>
  `,
  styles: [`
    .container {
      padding: 24px;
    }
  `]
})
export class FeedbackReportsComponent { }