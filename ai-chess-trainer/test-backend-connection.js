// Test backend connection
const axios = require('axios');

async function testBackend() {
  try {
    console.log('🧪 Testing backend connection...');
    
    // Test health endpoint
    const healthResponse = await axios.get('http://localhost:8001/health');
    console.log('✅ Health check:', healthResponse.data);
    
    // Test Stockfish game start
    const gameResponse = await axios.post('http://localhost:8001/stockfish_game/start', {
      player_color: 'white',
      engine_depth: 10
    });
    console.log('✅ Stockfish game start:', gameResponse.data);
    
  } catch (error) {
    console.error('❌ Backend test failed:', error.message);
    if (error.response) {
      console.error('Response status:', error.response.status);
      console.error('Response data:', error.response.data);
    }
  }
}

testBackend();