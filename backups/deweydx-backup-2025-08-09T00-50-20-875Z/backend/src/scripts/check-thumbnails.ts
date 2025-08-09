#!/usr/bin/env node

import { dbPool } from '../utils/dbPool';

/**
 * Script to check thumbnail URLs in the pg_catalog table
 */
async function checkThumbnails() {
  try {
    console.log('🔍 Checking thumbnail URLs in pg_catalog table...\n');
    
    // Check total records with thumbnails
    const withThumbnails: any = await dbPool.query(`
      SELECT COUNT(*) as count
      FROM pg_catalog 
      WHERE thumbnail IS NOT NULL AND thumbnail != ''
    `, [], 'withThumbnails');
    
    const withoutThumbnails: any = await dbPool.query(`
      SELECT COUNT(*) as count
      FROM pg_catalog 
      WHERE thumbnail IS NULL OR thumbnail = ''
    `, [], 'withoutThumbnails');
    
    console.log(`📊 Records with thumbnails: ${withThumbnails.rows[0].count}`);
    console.log(`📊 Records without thumbnails: ${withoutThumbnails.rows[0].count}`);
    
    // Sample thumbnail URLs
    const sampleThumbnails: any = await dbPool.query(`
      SELECT title, thumbnail
      FROM pg_catalog 
      WHERE thumbnail IS NOT NULL AND thumbnail != ''
      LIMIT 10
    `, [], 'sampleThumbnails');
    
    console.log('\n🖼️  Sample thumbnail URLs:');
    sampleThumbnails.rows.forEach((row: any, index: number) => {
      console.log(`\n${index + 1}. ${row.title}`);
      console.log(`   Thumbnail: ${row.thumbnail}`);
    });
    
    // Check thumbnail URL patterns
    const urlPatterns: any = await dbPool.query(`
      SELECT 
        CASE 
          WHEN thumbnail LIKE '%books.google.com%' THEN 'Google Books'
          WHEN thumbnail LIKE '%covers.openlibrary.org%' THEN 'Open Library'
          WHEN thumbnail LIKE '%amazon.com%' THEN 'Amazon'
          ELSE 'Other'
        END as source,
        COUNT(*) as count
      FROM pg_catalog 
      WHERE thumbnail IS NOT NULL AND thumbnail != ''
      GROUP BY 
        CASE 
          WHEN thumbnail LIKE '%books.google.com%' THEN 'Google Books'
          WHEN thumbnail LIKE '%covers.openlibrary.org%' THEN 'Open Library'
          WHEN thumbnail LIKE '%amazon.com%' THEN 'Amazon'
          ELSE 'Other'
        END
      ORDER BY count DESC
    `, [], 'urlPatterns');
    
    console.log('\n🌐 Thumbnail URL sources:');
    urlPatterns.rows.forEach((row: any) => {
      console.log(`  ${row.source}: ${row.count} images`);
    });
    
  } catch (error) {
    console.error('❌ Error checking thumbnails:', error);
  } finally {
    process.exit(0);
  }
}

// Run the script
if (require.main === module) {
  checkThumbnails();
}

export { checkThumbnails };