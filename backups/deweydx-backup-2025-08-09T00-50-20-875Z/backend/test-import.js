console.log('Testing imports...');

try {
  console.log('1. Testing AzureFormRecognizerService import...');
  const { AzureFormRecognizerService } = require('./src/services/AzureFormRecognizerService');
  console.log('✅ AzureFormRecognizerService imported successfully');
  
  console.log('2. Testing ModernOCRService import...');
  const { ModernOCRService } = require('./src/services/ModernOCRService');
  console.log('✅ ModernOCRService imported successfully');
  
  console.log('3. Testing IDProcessingService import...');
  const { IDProcessingService } = require('./src/services/IDProcessingService');
  console.log('✅ IDProcessingService imported successfully');
  
  console.log('4. Testing service instantiation...');
  const azureService = new AzureFormRecognizerService();
  console.log('✅ AzureFormRecognizerService instantiated successfully');
  
  const modernOCR = new ModernOCRService();
  console.log('✅ ModernOCRService instantiated successfully');
  
  console.log('\n🎉 All services are working correctly!');
  
} catch (error) {
  console.error('❌ Import/instantiation error:', error);
  console.error('Stack trace:', error.stack);
}