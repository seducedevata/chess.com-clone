// Quick test to see if the Stockfish start endpoint is working
const axios = require('axios');

async function testStockfishStart() {
  try {
    console.log('🧪 Testing Stockfish game start endpoint...');
    
    const response = await axios.post('http://localhost:8081/stockfish_game/start', {
      player_color: 'white',
      engine_depth: 10
    }, {
      timeout: 5000 // 5 second timeout
    });
    
    console.log('✅ Success! Response:', response.data);
  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.response) {
      console.error('Response status:', error.response.status);
      console.error('Response data:', error.response.data);
    }
  }
}

testStockfishStart();