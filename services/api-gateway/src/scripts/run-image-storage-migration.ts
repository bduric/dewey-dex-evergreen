/**
 * Run image storage migration
 * Adds image storage columns to users table
 */

import { readFileSync } from 'fs';
import { join } from 'path';
import { dbPool } from '../utils/dbPool';

async function runImageStorageMigration() {
  try {
    console.log('Starting image storage migration...');

    // Read the migration SQL file
    const migrationPath = join(__dirname, '../models/migrations/add_image_storage_to_users.sql');
    const migrationSQL = readFileSync(migrationPath, 'utf8');

    console.log('Executing migration SQL...');
    
    // Execute the migration
    await dbPool.query(migrationSQL, [], 'runImageStorageMigration');

    console.log('✓ Image storage migration completed successfully!');
    console.log('\nAdded columns to users table:');
    console.log('- id_image_data (BYTEA)');
    console.log('- id_image_mime_type (VARCHAR)');
    console.log('- id_image_size (INTEGER)');
    console.log('- id_image_filename (VARCHAR)');
    console.log('\nAdded indexes:');
    console.log('- idx_users_has_id_image');

  } catch (error) {
    console.error('✗ Migration failed:', error);
    process.exit(1);
  } finally {
    // Close database connection
    process.exit(0);
  }
}

// Run the migration
runImageStorageMigration();