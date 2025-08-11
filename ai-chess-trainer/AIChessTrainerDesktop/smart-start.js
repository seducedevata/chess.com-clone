#!/usr/bin/env node

const { spawn } = require('child_process');
const { cleanup } = require('./cleanup');
const path = require('path');

let processes = [];

function spawnProcess(name, command, args, options = {}) {
  console.log(`🚀 Starting ${name}...`);
  
  const proc = spawn(command, args, {
    stdio: 'inherit',
    shell: true,
    ...options
  });
  
  proc.on('error', (error) => {
    console.error(`❌ ${name} error:`, error.message);
  });
  
  proc.on('exit', (code) => {
    console.log(`🔚 ${name} exited with code ${code}`);
  });
  
  processes.push({ name, proc });
  return proc;
}

async function startApp() {
  console.log('🎮 Starting AI Chess Trainer...');
  
  // Clean up any existing processes
  await cleanup();
  
  // Start backend
  const backend = spawnProcess(
    'Backend', 
    'python', 
    ['-m', 'app.main'], 
    { cwd: path.join(__dirname, '..', 'backend') }
  );
  
  // Wait a bit for backend to start
  await new Promise(resolve => setTimeout(resolve, 2000));
  
  // Start Metro
  const metro = spawnProcess(
    'Metro',
    'npx',
    ['react-native', 'start', '--port', '8083', '--verbose']
  );
  
  // Wait a bit for Metro to start
  await new Promise(resolve => setTimeout(resolve, 3000));
  
  // Start Windows app
  const windows = spawnProcess(
    'Windows App',
    'npx',
    ['@react-native-community/cli', 'run-windows', '--logging']
  );
  
  console.log('✅ All services started!');
  console.log('📱 Windows app should open automatically');
  console.log('🔗 Backend: http://localhost:8081');
  console.log('🔗 Metro: http://localhost:8083');
  console.log('\n💡 Press Ctrl+C to stop all services');
}

// Handle cleanup on exit
async function handleExit() {
  console.log('\n🛑 Shutting down all services...');
  
  // Kill all spawned processes
  processes.forEach(({ name, proc }) => {
    if (!proc.killed) {
      console.log(`🔪 Killing ${name}...`);
      proc.kill('SIGTERM');
    }
  });
  
  // Clean up ports
  await cleanup();
  
  console.log('👋 Goodbye!');
  process.exit(0);
}

process.on('SIGINT', handleExit);
process.on('SIGTERM', handleExit);

// Start the app
startApp().catch(error => {
  console.error('❌ Failed to start app:', error);
  handleExit();
});
