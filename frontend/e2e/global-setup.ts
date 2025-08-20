import { chromium, FullConfig } from '@playwright/test';

async function globalSetup(config: FullConfig) {
  console.log('Starting global setup...');
  
  // Start services if not already running
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  try {
    // Wait for backend to be ready
    console.log('Waiting for backend service...');
    let backendReady = false;
    let attempts = 0;
    const maxAttempts = 30;
    
    while (!backendReady && attempts < maxAttempts) {
      try {
        const response = await page.goto('http://localhost:8080/health', { 
          waitUntil: 'networkidle',
          timeout: 5000 
        });
        if (response?.ok()) {
          backendReady = true;
          console.log('Backend service is ready');
        }
      } catch (error) {
        attempts++;
        console.log(`Backend not ready, attempt ${attempts}/${maxAttempts}`);
        await page.waitForTimeout(2000);
      }
    }
    
    if (!backendReady) {
      throw new Error('Backend service failed to start within timeout');
    }
    
    // Wait for frontend to be ready
    console.log('Waiting for frontend service...');
    let frontendReady = false;
    attempts = 0;
    
    while (!frontendReady && attempts < maxAttempts) {
      try {
        const response = await page.goto('http://localhost:4200', { 
          waitUntil: 'networkidle',
          timeout: 5000 
        });
        if (response?.ok()) {
          frontendReady = true;
          console.log('Frontend service is ready');
        }
      } catch (error) {
        attempts++;
        console.log(`Frontend not ready, attempt ${attempts}/${maxAttempts}`);
        await page.waitForTimeout(2000);
      }
    }
    
    if (!frontendReady) {
      throw new Error('Frontend service failed to start within timeout');
    }
    
    // Seed test data
    console.log('Seeding test data...');
    await seedTestData(page);
    
    console.log('Global setup completed successfully');
    
  } catch (error) {
    console.error('Global setup failed:', error);
    throw error;
  } finally {
    await browser.close();
  }
}

async function seedTestData(page: any) {
  try {
    // Create test users via API
    const testUsers = [
      {
        email: 'admin@test.com',
        password: 'Admin123!',
        firstName: 'Test',
        lastName: 'Admin',
        role: 'SuperAdmin'
      },
      {
        email: 'hr@test.com',
        password: 'Hr123!',
        firstName: 'Jane',
        lastName: 'Smith',
        role: 'HR'
      },
      {
        email: 'interviewer@test.com',
        password: 'Interviewer123!',
        firstName: 'John',
        lastName: 'Doe',
        role: 'Interviewer'
      }
    ];
    
    for (const user of testUsers) {
      try {
        await page.evaluate(async (userData) => {
          const response = await fetch('http://localhost:8080/api/auth/register', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(userData)
          });
          
          if (!response.ok && response.status !== 409) { // 409 = user already exists
            throw new Error(`Failed to create user: ${response.statusText}`);
          }
        }, user);
        
        console.log(`Created test user: ${user.email}`);
      } catch (error) {
        console.log(`User ${user.email} may already exist, skipping...`);
      }
    }
    
    // Seed question bank
    const testQuestions = [
      {
        technology: 'JavaScript',
        difficulty: 'Medium',
        questionText: 'Explain the concept of closures in JavaScript.',
        answer: 'A closure is a function that has access to variables in its outer scope even after the outer function has returned.',
        type: 'Technical'
      },
      {
        technology: 'React',
        difficulty: 'Medium',
        questionText: 'What is the difference between state and props in React?',
        answer: 'State is internal to a component and can be changed, while props are passed from parent components and are read-only.',
        type: 'Technical'
      },
      {
        technology: 'Node.js',
        difficulty: 'Hard',
        questionText: 'Explain the event loop in Node.js.',
        answer: 'The event loop is what allows Node.js to perform non-blocking I/O operations by offloading operations to the system kernel.',
        type: 'Technical'
      }
    ];
    
    // Login as admin to seed questions
    const loginResponse = await page.evaluate(async () => {
      const response = await fetch('http://localhost:8080/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: 'admin@test.com',
          password: 'Admin123!'
        })
      });
      
      if (response.ok) {
        const data = await response.json();
        return data.token;
      }
      return null;
    });
    
    if (loginResponse) {
      for (const question of testQuestions) {
        try {
          await page.evaluate(async ({ questionData, token }) => {
            const response = await fetch('http://localhost:8080/api/questions', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
              },
              body: JSON.stringify(questionData)
            });
            
            if (!response.ok && response.status !== 409) {
              throw new Error(`Failed to create question: ${response.statusText}`);
            }
          }, { questionData: question, token: loginResponse });
          
          console.log(`Created test question: ${question.questionText.substring(0, 50)}...`);
        } catch (error) {
          console.log(`Question may already exist, skipping...`);
        }
      }
    }
    
    console.log('Test data seeding completed');
    
  } catch (error) {
    console.error('Failed to seed test data:', error);
    // Don't throw here as tests might still work without seeded data
  }
}

export default globalSetup;