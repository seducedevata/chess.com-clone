#!/usr/bin/env node

const { intelligentPortCheck } = require('./cleanup');

async function showStatus() {
  console.log('🔍 AI Chess Trainer Status Check');
  console.log('================================');
  
  const runningServices = await intelligentPortCheck();
  
  if (runningServices.length === 0) {
    console.log('✅ All ports are free - ready to start fresh!');
    return;
  }
  
  console.log('\n📊 Running Services:');
  runningServices.forEach(service => {
    const status = service.isHealthy ? '🟢 Healthy' : 
                   service.shouldKill ? '🟡 Needs Restart' : '🔴 Unknown';
    
    console.log(`  ${service.name}:`);
    console.log(`    Port: ${service.port}`);
    console.log(`    PID: ${service.pid}`);
    console.log(`    Process: ${service.name}`);
    console.log(`    Status: ${status}`);
    console.log(`    Action: ${service.shouldKill ? 'Will be restarted' : 'Will be kept running'}`);
    console.log('');
  });
  
  const healthyServices = runningServices.filter(s => !s.shouldKill);
  const needsRestart = runningServices.filter(s => s.shouldKill);
  
  console.log('📈 Summary:');
  console.log(`  🟢 Healthy services: ${healthyServices.length}`);
  console.log(`  🟡 Services needing restart: ${needsRestart.length}`);
  
  if (healthyServices.length > 0) {
    console.log('\n💡 Tip: Healthy services will be kept running during cleanup');
  }
}

if (require.main === module) {
  showStatus().then(() => process.exit(0));
}

module.exports = { showStatus };