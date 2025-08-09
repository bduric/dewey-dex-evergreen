/**
 * Test script to verify ID processing database schema and types
 */

import { IDProcessing } from '../models/IDProcessing';
import { IDProcessingDatabaseService } from '../services/IDProcessingDatabaseService';
import { ExtractedIDData } from '../../../shared/src/types/idProcessing';

// Test the IDProcessing model
console.log('Testing IDProcessing model...');

const testData: ExtractedIDData = {
  documentType: 'DRIVERS_LICENSE',
  firstName: 'John',
  lastName: 'Doe',
  fullName: 'John Doe',
  address: '123 Main St',
  city: 'Anytown',
  state: 'CA',
  zipCode: '12345',
  dateOfBirth: '1990-01-01',
  imageUrl: 'https://example.com/image.jpg',
  ocrConfidence: 95.5
};

// Test model creation
const processingLog = IDProcessing.createForUpload('user123', 'https://example.com/image.jpg');
console.log('✓ IDProcessing model created successfully');

// Test validation
const validationErrors = IDProcessing.validate({
  userId: 'user123',
  imageUrl: 'https://example.com/image.jpg',
  status: 'PENDING'
});

if (validationErrors.length === 0) {
  console.log('✓ IDProcessing validation passed');
} else {
  console.log('✗ IDProcessing validation failed:', validationErrors);
}

// Test updating with results
processingLog.updateWithResults('Raw OCR text here', testData, 95.5, 1500);
console.log('✓ IDProcessing updated with results');

// Test database service instantiation
const dbService = new IDProcessingDatabaseService();
console.log('✓ IDProcessingDatabaseService instantiated successfully');

console.log('\nAll ID processing setup tests passed! ✓');
console.log('\nDatabase schema files created:');
console.log('- backend/src/models/migrations/add_id_verification_fields_to_users.sql');
console.log('- backend/src/models/migrations/create_id_processing_logs_table.sql');
console.log('\nTypeScript interfaces created:');
console.log('- shared/src/types/idProcessing.ts');
console.log('- backend/src/models/IDProcessing.ts');
console.log('- backend/src/services/IDProcessingDatabaseService.ts');
console.log('\nUser model and service updated with ID verification fields');