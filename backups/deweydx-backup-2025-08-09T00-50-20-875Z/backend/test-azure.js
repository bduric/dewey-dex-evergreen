const { DocumentAnalysisClient, AzureKeyCredential } = require('@azure/ai-form-recognizer');

async function testAzureFormRecognizer() {
  try {
    console.log('🔍 Testing Azure Form Recognizer connection...\n');
    
    const endpoint = process.env.AZURE_FORM_RECOGNIZER_ENDPOINT || 'https://dd-library-form-recognition.cognitiveservices.azure.com/';
  const apiKey = process.env.AZURE_FORM_RECOGNIZER_API_KEY || '';
    
    console.log('Endpoint:', endpoint);
    console.log('API Key:', apiKey ? `${apiKey.substring(0, 10)}...` : 'Not set');
    
    if (!endpoint || !apiKey) {
      throw new Error('Azure Form Recognizer credentials not configured');
    }

    const client = new DocumentAnalysisClient(
      endpoint,
      new AzureKeyCredential(apiKey)
    );
    
    console.log('✅ Client created successfully');
    
    // Test with a simple connection check first
    console.log('🧪 Testing connection...');
    
    // Create a minimal test - just try to start analysis with empty buffer to test auth
    try {
      const testBuffer = Buffer.from('test');
      const poller = await client.beginAnalyzeDocument(
        'prebuilt-idDocument',
        testBuffer,
        {
          contentType: 'image/jpeg'
        }
      );
      
      // We expect this to fail with invalid image, but it should authenticate first
      await poller.pollUntilDone();
      
    } catch (error) {
      // Check if it's an authentication error or just invalid image
      if (error.code === 'InvalidImage' || error.message.includes('invalid') || error.message.includes('image')) {
        console.log('✅ Authentication successful (got expected invalid image error)');
        console.log('🎉 Azure Form Recognizer is properly configured!');
        return;
      } else {
        throw error;
      }
    }
    
  } catch (error) {
    console.error('❌ Error testing Azure Form Recognizer:', error);
    
    if (error.code) {
      console.error('Error code:', error.code);
    }
    if (error.status) {
      console.error('HTTP status:', error.status);
    }
    if (error.message) {
      console.error('Error message:', error.message);
    }
    
    // Common error troubleshooting
    if (error.code === 'Unauthorized' || error.status === 401) {
      console.error('\n💡 Troubleshooting: Check your API key');
    } else if (error.code === 'NotFound' || error.status === 404) {
      console.error('\n💡 Troubleshooting: Check your endpoint URL');
    } else if (error.message.includes('ENOTFOUND')) {
      console.error('\n💡 Troubleshooting: Check your internet connection and endpoint URL');
    }
  }
}

testAzureFormRecognizer();