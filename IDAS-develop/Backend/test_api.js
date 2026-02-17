const axios = require('axios');

async function testAPI() {
  try {
    console.log('🧪 Testing IDAS API...');
    
    // Test data
    const testData = {
      node: 0,
      base: 1,
      temperatures: ["25.5", "NAN", "30.2", "NAN", "28.1", "26.8"]
    };
    
    console.log('📤 Sending test data:', JSON.stringify(testData, null, 2));
    
    const response = await axios.post('http://localhost:5000/api/sensor-data', testData, {
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    console.log('✅ API Response:', response.data);
    
  } catch (error) {
    console.error('❌ API Test Failed:', error.message);
    if (error.response) {
      console.error('Response status:', error.response.status);
      console.error('Response data:', error.response.data);
    }
  }
}

testAPI();
