import { test, expect, Page } from '@playwright/test';

// Test data
const testData = {
  superAdmin: {
    email: 'admin@test.com',
    password: 'Admin123!'
  },
  hr: {
    email: 'hr@test.com',
    password: 'Hr123!',
    firstName: 'Jane',
    lastName: 'Smith'
  },
  interviewer: {
    email: 'interviewer@test.com',
    password: 'Interviewer123!',
    firstName: 'John',
    lastName: 'Doe'
  },
  candidate: {
    name: 'Alice Johnson',
    email: 'alice@test.com',
    experience: 'Mid',
    technologies: ['JavaScript', 'React', 'Node.js']
  },
  interview: {
    title: 'Frontend Developer Interview',
    date: new Date(Date.now() + 24 * 60 * 60 * 1000), // Tomorrow
    duration: 60
  }
};

test.describe('Complete Interview Workflow E2E Tests', () => {
  let adminPage: Page;
  let hrPage: Page;
  let interviewerPage: Page;
  let candidatePage: Page;

  test.beforeAll(async ({ browser }) => {
    // Create separate browser contexts for each user role
    const adminContext = await browser.newContext();
    const hrContext = await browser.newContext();
    const interviewerContext = await browser.newContext();
    const candidateContext = await browser.newContext();

    adminPage = await adminContext.newPage();
    hrPage = await hrContext.newPage();
    interviewerPage = await interviewerContext.newPage();
    candidatePage = await candidateContext.newPage();
  });

  test.afterAll(async () => {
    await adminPage.close();
    await hrPage.close();
    await interviewerPage.close();
    await candidatePage.close();
  });

  test('Complete interview workflow from setup to feedback', async () => {
    // Step 1: Super Admin sets up AI configuration and creates users
    await test.step('Super Admin: Configure AI and create users', async () => {
      await adminPage.goto('/login');
      await adminPage.fill('[data-testid="email-input"]', testData.superAdmin.email);
      await adminPage.fill('[data-testid="password-input"]', testData.superAdmin.password);
      await adminPage.click('[data-testid="login-button"]');
      
      await expect(adminPage).toHaveURL('/admin/dashboard');

      // Configure AI settings
      await adminPage.click('[data-testid="ai-configuration-tab"]');
      await adminPage.fill('[data-testid="openai-api-key"]', 'test-openai-key');
      await adminPage.check('[data-testid="openai-enabled"]');
      await adminPage.click('[data-testid="save-ai-config"]');
      
      await expect(adminPage.locator('[data-testid="success-message"]')).toBeVisible();

      // Create HR user
      await adminPage.click('[data-testid="user-management-tab"]');
      await adminPage.click('[data-testid="add-user-button"]');
      await adminPage.fill('[data-testid="user-email"]', testData.hr.email);
      await adminPage.fill('[data-testid="user-first-name"]', testData.hr.firstName);
      await adminPage.fill('[data-testid="user-last-name"]', testData.hr.lastName);
      await adminPage.selectOption('[data-testid="user-role"]', 'HR');
      await adminPage.fill('[data-testid="user-password"]', testData.hr.password);
      await adminPage.click('[data-testid="create-user-button"]');
      
      await expect(adminPage.locator('[data-testid="user-created-message"]')).toBeVisible();

      // Create Interviewer user
      await adminPage.click('[data-testid="add-user-button"]');
      await adminPage.fill('[data-testid="user-email"]', testData.interviewer.email);
      await adminPage.fill('[data-testid="user-first-name"]', testData.interviewer.firstName);
      await adminPage.fill('[data-testid="user-last-name"]', testData.interviewer.lastName);
      await adminPage.selectOption('[data-testid="user-role"]', 'Interviewer');
      await adminPage.fill('[data-testid="user-password"]', testData.interviewer.password);
      await adminPage.click('[data-testid="create-user-button"]');
      
      await expect(adminPage.locator('[data-testid="user-created-message"]')).toBeVisible();
    });

    // Step 2: HR schedules an interview
    let interviewLink: string;
    await test.step('HR: Schedule interview and upload candidate resume', async () => {
      await hrPage.goto('/login');
      await hrPage.fill('[data-testid="email-input"]', testData.hr.email);
      await hrPage.fill('[data-testid="password-input"]', testData.hr.password);
      await hrPage.click('[data-testid="login-button"]');
      
      await expect(hrPage).toHaveURL('/hr/dashboard');

      // Schedule interview
      await hrPage.click('[data-testid="schedule-interview-button"]');
      await hrPage.fill('[data-testid="interview-title"]', testData.interview.title);
      await hrPage.fill('[data-testid="candidate-name"]', testData.candidate.name);
      await hrPage.fill('[data-testid="candidate-email"]', testData.candidate.email);
      
      // Set interview date and time
      const tomorrow = testData.interview.date.toISOString().split('T')[0];
      await hrPage.fill('[data-testid="interview-date"]', tomorrow);
      await hrPage.fill('[data-testid="interview-time"]', '14:00');
      
      // Select interviewer
      await hrPage.selectOption('[data-testid="interviewer-select"]', testData.interviewer.email);
      
      // Set candidate details
      await hrPage.selectOption('[data-testid="experience-level"]', testData.candidate.experience);
      for (const tech of testData.candidate.technologies) {
        await hrPage.check(`[data-testid="tech-${tech.toLowerCase()}"]`);
      }
      
      // Upload resume (mock file)
      const fileInput = hrPage.locator('[data-testid="resume-upload"]');
      await fileInput.setInputFiles({
        name: 'resume.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('Mock PDF content')
      });
      
      await hrPage.click('[data-testid="schedule-button"]');
      
      await expect(hrPage.locator('[data-testid="interview-scheduled-message"]')).toBeVisible();
      
      // Get the interview link
      interviewLink = await hrPage.locator('[data-testid="interview-link"]').textContent() || '';
      expect(interviewLink).toBeTruthy();
    });

    // Step 3: Interviewer prepares for the interview
    await test.step('Interviewer: Review interview details and prepare questions', async () => {
      await interviewerPage.goto('/login');
      await interviewerPage.fill('[data-testid="email-input"]', testData.interviewer.email);
      await interviewerPage.fill('[data-testid="password-input"]', testData.interviewer.password);
      await interviewerPage.click('[data-testid="login-button"]');
      
      await expect(interviewerPage).toHaveURL('/interviewer/dashboard');

      // View scheduled interviews
      await interviewerPage.click('[data-testid="my-interviews-tab"]');
      await expect(interviewerPage.locator('[data-testid="interview-card"]')).toBeVisible();
      
      // Click on the interview to view details
      await interviewerPage.click('[data-testid="interview-card"]');
      
      // Verify interview details
      await expect(interviewerPage.locator('[data-testid="candidate-name"]')).toContainText(testData.candidate.name);
      await expect(interviewerPage.locator('[data-testid="candidate-technologies"]')).toContainText('JavaScript');
      
      // Generate AI questions
      await interviewerPage.click('[data-testid="generate-questions-button"]');
      await expect(interviewerPage.locator('[data-testid="ai-questions-loading"]')).toBeVisible();
      await expect(interviewerPage.locator('[data-testid="ai-questions-list"]')).toBeVisible();
      
      // Verify questions are generated
      const questionCount = await interviewerPage.locator('[data-testid="question-item"]').count();
      expect(questionCount).toBeGreaterThan(0);
    });

    // Step 4: Candidate joins the interview
    await test.step('Candidate: Join interview via guest link', async () => {
      await candidatePage.goto(interviewLink);
      
      // Guest access page
      await candidatePage.fill('[data-testid="candidate-name-input"]', testData.candidate.name);
      await candidatePage.click('[data-testid="join-interview-button"]');
      
      // Camera and microphone permissions (mock)
      await candidatePage.click('[data-testid="allow-camera-button"]');
      await candidatePage.click('[data-testid="allow-microphone-button"]');
      
      await expect(candidatePage.locator('[data-testid="interview-room"]')).toBeVisible();
      await expect(candidatePage.locator('[data-testid="waiting-message"]')).toContainText('Waiting for interviewer');
    });

    // Step 5: Interviewer starts the interview
    await test.step('Interviewer: Start interview and conduct session', async () => {
      await interviewerPage.click('[data-testid="start-interview-button"]');
      
      await expect(interviewerPage.locator('[data-testid="interview-room"]')).toBeVisible();
      await expect(interviewerPage.locator('[data-testid="candidate-video"]')).toBeVisible();
      
      // Start recording
      await interviewerPage.click('[data-testid="start-recording-button"]');
      await expect(interviewerPage.locator('[data-testid="recording-indicator"]')).toBeVisible();
      
      // Ask questions from database
      await interviewerPage.click('[data-testid="database-questions-tab"]');
      await interviewerPage.click('[data-testid="question-item"]:first-child');
      
      // Use AI assistant
      await interviewerPage.click('[data-testid="ai-assistant-panel"]');
      await interviewerPage.fill('[data-testid="ai-context-input"]', 'The candidate mentioned React experience');
      await interviewerPage.click('[data-testid="generate-followup-button"]');
      
      await expect(interviewerPage.locator('[data-testid="ai-suggestions"]')).toBeVisible();
      
      // Share code editor
      await interviewerPage.click('[data-testid="share-code-editor-button"]');
      await expect(interviewerPage.locator('[data-testid="code-editor"]')).toBeVisible();
    });

    // Step 6: Candidate interacts during interview
    await test.step('Candidate: Participate in interview and use code editor', async () => {
      // Verify candidate can see the interview room
      await expect(candidatePage.locator('[data-testid="interviewer-video"]')).toBeVisible();
      await expect(candidatePage.locator('[data-testid="interview-status"]')).toContainText('In Progress');
      
      // Use code editor when shared
      await expect(candidatePage.locator('[data-testid="code-editor"]')).toBeVisible();
      await candidatePage.fill('[data-testid="code-editor"] .monaco-editor', 'function fibonacci(n) {\n  return n <= 1 ? n : fibonacci(n-1) + fibonacci(n-2);\n}');
      
      // Verify real-time transcription
      await expect(candidatePage.locator('[data-testid="transcription-display"]')).toBeVisible();
    });

    // Step 7: End interview and provide feedback
    await test.step('Interviewer: End interview and submit feedback', async () => {
      // Stop recording
      await interviewerPage.click('[data-testid="stop-recording-button"]');
      await expect(interviewerPage.locator('[data-testid="recording-stopped-message"]')).toBeVisible();
      
      // End interview
      await interviewerPage.click('[data-testid="end-interview-button"]');
      
      // Feedback form
      await expect(interviewerPage.locator('[data-testid="feedback-form"]')).toBeVisible();
      
      // Rate candidate
      await interviewerPage.click('[data-testid="technical-rating-8"]');
      await interviewerPage.click('[data-testid="communication-rating-7"]');
      await interviewerPage.click('[data-testid="overall-rating-8"]');
      
      // Provide written feedback
      await interviewerPage.fill('[data-testid="feedback-text"]', 'Strong technical skills, good problem-solving approach. Recommended for next round.');
      
      // Submit feedback
      await interviewerPage.click('[data-testid="submit-feedback-button"]');
      
      await expect(interviewerPage.locator('[data-testid="feedback-submitted-message"]')).toBeVisible();
    });

    // Step 8: HR receives feedback and assessment
    await test.step('HR: Review feedback and AI assessment', async () => {
      // Navigate to feedback reports
      await hrPage.click('[data-testid="feedback-reports-tab"]');
      
      // Wait for AI assessment to be generated
      await hrPage.waitForSelector('[data-testid="assessment-ready"]', { timeout: 30000 });
      
      // View the interview feedback
      await hrPage.click('[data-testid="view-feedback-button"]');
      
      // Verify feedback details
      await expect(hrPage.locator('[data-testid="interviewer-rating"]')).toContainText('8/10');
      await expect(hrPage.locator('[data-testid="interviewer-feedback"]')).toContainText('Strong technical skills');
      
      // Verify AI assessment
      await expect(hrPage.locator('[data-testid="ai-assessment"]')).toBeVisible();
      await expect(hrPage.locator('[data-testid="ai-technical-score"]')).toBeVisible();
      await expect(hrPage.locator('[data-testid="ai-communication-score"]')).toBeVisible();
      
      // Download interview recording
      await hrPage.click('[data-testid="download-recording-button"]');
      
      // Verify email notification was sent (check UI indicator)
      await expect(hrPage.locator('[data-testid="email-sent-indicator"]')).toBeVisible();
    });

    // Step 9: Verify system analytics and monitoring
    await test.step('Super Admin: Review analytics and system health', async () => {
      await adminPage.click('[data-testid="analytics-tab"]');
      
      // Verify interview statistics
      await expect(adminPage.locator('[data-testid="total-interviews"]')).toContainText('1');
      await expect(adminPage.locator('[data-testid="ai-usage-stats"]')).toBeVisible();
      
      // Check system health
      await adminPage.click('[data-testid="system-health-tab"]');
      await expect(adminPage.locator('[data-testid="database-status"]')).toContainText('Healthy');
      await expect(adminPage.locator('[data-testid="ai-services-status"]')).toContainText('Healthy');
      await expect(adminPage.locator('[data-testid="storage-status"]')).toContainText('Healthy');
    });
  });

  test('Error handling and recovery scenarios', async () => {
    await test.step('Handle network disconnection during interview', async () => {
      // Simulate network issues
      await interviewerPage.context().setOffline(true);
      
      // Verify error handling
      await expect(interviewerPage.locator('[data-testid="connection-error"]')).toBeVisible();
      
      // Restore connection
      await interviewerPage.context().setOffline(false);
      
      // Verify reconnection
      await expect(interviewerPage.locator('[data-testid="connection-restored"]')).toBeVisible();
    });

    await test.step('Handle AI service failures gracefully', async () => {
      // Mock AI service failure
      await interviewerPage.route('**/api/ai/**', route => route.abort());
      
      await interviewerPage.click('[data-testid="generate-questions-button"]');
      
      // Verify fallback behavior
      await expect(interviewerPage.locator('[data-testid="ai-service-error"]')).toBeVisible();
      await expect(interviewerPage.locator('[data-testid="fallback-questions"]')).toBeVisible();
    });

    await test.step('Handle recording service failures', async () => {
      // Mock recording service failure
      await interviewerPage.route('**/api/recording/**', route => route.abort());
      
      await interviewerPage.click('[data-testid="start-recording-button"]');
      
      // Verify error handling
      await expect(interviewerPage.locator('[data-testid="recording-error"]')).toBeVisible();
      await expect(interviewerPage.locator('[data-testid="continue-without-recording"]')).toBeVisible();
    });
  });

  test('Security and access control validation', async () => {
    await test.step('Verify role-based access control', async () => {
      // Try to access admin panel as HR user
      await hrPage.goto('/admin/dashboard');
      await expect(hrPage).toHaveURL('/unauthorized');
      
      // Try to access HR panel as interviewer
      await interviewerPage.goto('/hr/dashboard');
      await expect(interviewerPage).toHaveURL('/unauthorized');
    });

    await test.step('Verify guest link security', async () => {
      // Try to access interview with invalid link
      await candidatePage.goto('/interview/invalid-link');
      await expect(candidatePage.locator('[data-testid="invalid-link-error"]')).toBeVisible();
      
      // Try to access interview after it has ended
      await candidatePage.goto(interviewLink);
      await expect(candidatePage.locator('[data-testid="interview-ended-message"]')).toBeVisible();
    });

    await test.step('Verify data privacy and cleanup', async () => {
      // Verify sensitive data is not exposed in client-side code
      const response = await candidatePage.goto('/');
      const content = await response?.text();
      
      expect(content).not.toContain('api-key');
      expect(content).not.toContain('secret');
      expect(content).not.toContain('password');
    });
  });

  test('Performance and scalability validation', async () => {
    await test.step('Verify page load times', async () => {
      const startTime = Date.now();
      await hrPage.goto('/hr/dashboard');
      const loadTime = Date.now() - startTime;
      
      expect(loadTime).toBeLessThan(3000); // Page should load within 3 seconds
    });

    await test.step('Verify WebRTC connection establishment time', async () => {
      const startTime = Date.now();
      await interviewerPage.click('[data-testid="start-interview-button"]');
      await interviewerPage.waitForSelector('[data-testid="candidate-video"]');
      const connectionTime = Date.now() - startTime;
      
      expect(connectionTime).toBeLessThan(10000); // WebRTC should connect within 10 seconds
    });

    await test.step('Verify AI response times', async () => {
      const startTime = Date.now();
      await interviewerPage.click('[data-testid="generate-questions-button"]');
      await interviewerPage.waitForSelector('[data-testid="ai-questions-list"]');
      const responseTime = Date.now() - startTime;
      
      expect(responseTime).toBeLessThan(15000); // AI should respond within 15 seconds
    });
  });
});