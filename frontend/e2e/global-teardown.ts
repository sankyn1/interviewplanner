import { FullConfig } from '@playwright/test';

async function globalTeardown(config: FullConfig) {
  console.log('Starting global teardown...');
  
  try {
    // Clean up test data if needed
    console.log('Cleaning up test data...');
    
    // Note: In a real scenario, you might want to clean up test data
    // For now, we'll just log that teardown is complete
    
    console.log('Global teardown completed successfully');
    
  } catch (error) {
    console.error('Global teardown failed:', error);
    // Don't throw here as it might prevent other cleanup
  }
}

export default globalTeardown;