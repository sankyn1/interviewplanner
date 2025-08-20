import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-feedback-form',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="container">
      <h1>Feedback Form</h1>
      <p>This component will be implemented in task 15.</p>
    </div>
  `,
  styles: [`
    .container {
      padding: 24px;
    }
  `]
})
export class FeedbackFormComponent { }