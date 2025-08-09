import { dbPool } from '../utils/dbPool';

/**
 * Initialize item_availability column with default values
 */
async function initializeItemAvailability() {
  try {
    console.log('Initializing item_availability column...');
    
    // Set default availability for items that have NULL values
    const updateQuery = `
      UPDATE pg_catalog 
      SET item_availability = 1 
      WHERE item_availability IS NULL
    `;
    
    const result = await dbPool.query(updateQuery);
    console.log(`Updated ${result.rowCount} items with default availability`);
    
    // Check current status
    const statusQuery = `
      SELECT 
        COUNT(*) as total_items,
        COUNT(CASE WHEN item_availability > 0 THEN 1 END) as available_items,
        COUNT(CASE WHEN item_availability = 0 THEN 1 END) as unavailable_items,
        COUNT(CASE WHEN item_availability IS NULL THEN 1 END) as null_items
      FROM pg_catalog
    `;
    
    const statusResult = await dbPool.query(statusQuery);
    const stats = statusResult.rows[0];
    
    console.log('Current availability status:');
    console.log(`- Total items: ${stats.total_items}`);
    console.log(`- Available items: ${stats.available_items}`);
    console.log(`- Unavailable items: ${stats.unavailable_items}`);
    console.log(`- Items with NULL availability: ${stats.null_items}`);
    
    console.log('Item availability initialization complete!');
  } catch (error) {
    console.error('Error initializing item availability:', error);
    throw error;
  }
}

// Run if called directly
if (require.main === module) {
  initializeItemAvailability()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}

export { initializeItemAvailability };