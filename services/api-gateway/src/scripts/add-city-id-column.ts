import { dbPool } from '../utils/dbPool';

/**
 * Script to add city_id column to pg_catalog table
 */
async function addCityIdColumn() {
  try {
    console.log('🔧 Adding city_id column to pg_catalog table...\n');
    
    // Check if column already exists
    const columnCheck = await dbPool.query(`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'pg_catalog' AND column_name = 'city_id'
      );
    `);
    
    if (columnCheck.rows[0].exists) {
      console.log('✅ city_id column already exists in pg_catalog table');
      return;
    }
    
    // Add the city_id column
    await dbPool.query(`
      ALTER TABLE pg_catalog 
      ADD COLUMN city_id TEXT DEFAULT 'default';
    `);
    
    console.log('✅ Successfully added city_id column to pg_catalog table');
    
    // Create index for better performance
    await dbPool.query(`
      CREATE INDEX IF NOT EXISTS idx_pg_catalog_city_id ON pg_catalog(city_id);
    `);
    
    console.log('✅ Created index on city_id column');
    
    // Update existing records to have default city_id
    const updateResult = await dbPool.query(`
      UPDATE pg_catalog 
      SET city_id = 'default' 
      WHERE city_id IS NULL;
    `);
    
    console.log(`✅ Updated ${updateResult.rowCount} existing records with default city_id`);
    
    // Show final count
    const countResult = await dbPool.query(`
      SELECT COUNT(*) as total, city_id 
      FROM pg_catalog 
      GROUP BY city_id;
    `);
    
    console.log('\n📊 Records by city:');
    countResult.rows.forEach(row => {
      console.log(`   ${row.city_id}: ${row.total} records`);
    });
    
  } catch (error) {
    console.error('❌ Error adding city_id column:', error);
    throw error;
  } finally {
    await dbPool.end();
  }
}

// Run the script
addCityIdColumn()
  .then(() => {
    console.log('\n🎉 City ID column setup completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Script failed:', error);
    process.exit(1);
  });