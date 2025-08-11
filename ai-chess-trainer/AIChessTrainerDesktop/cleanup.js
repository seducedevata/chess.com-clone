#!/usr/bin/env node

const { exec } = require('child_process');
const os = require('os');
const axios = require('axios');

const PORTS_TO_CHECK = [
  { port: 8081, name: 'Python Backend', healthCheck: 'http://localhost:8081/health' },
  { port: 8083, name: 'Metro Bundler', healthCheck: null },
  { port: 3000, name: 'React Dev', healthCheck: null }
];

async function checkServiceHealth(url) {
  try {
    const response = await axios.get(url, { timeout: 2000 });
    return response.status === 200;
  } catch (error) {
    return false;
  }
}

async function getProcessInfo(port) {
  return new Promise((resolve) => {
    const isWindows = os.platform() === 'win32';
    
    if (isWindows) {
      exec(`netstat -ano | findstr :${port}`, (error, stdout) => {
        if (!stdout) {
          resolve(null);
          return;
        }
        
        const lines = stdout.split('\n').filter(line => line.trim());
        const processes = [];
        
        lines.forEach(line => {
          const parts = line.trim().split(/\s+/);
          if (parts.length >= 5) {
            const pid = parts[parts.length - 1];
            const state = parts[parts.length - 2];
            processes.push({ pid, state, line });
          }
        });
        
        if (processes.length > 0) {
          // Get process name
          const pid = processes[0].pid;
          exec(`tasklist /FI "PID eq ${pid}" /FO CSV /NH`, (nameError, nameStdout) => {
            let processName = 'Unknown';
            if (nameStdout) {
              const match = nameStdout.match(/"([^"]+)"/);
              if (match) processName = match[1];
            }
            
            resolve({
              pid,
              name: processName,
              port,
              processes: processes.length
            });
          });
        } else {
          resolve(null);
        }
      });
    } else {
      exec(`lsof -ti:${port}`, (error, stdout) => {
        if (!stdout) {
          resolve(null);
          return;
        }
        
        const pid = stdout.trim();
        exec(`ps -p ${pid} -o comm=`, (nameError, nameStdout) => {
          const processName = nameStdout ? nameStdout.trim() : 'Unknown';
          resolve({
            pid,
            name: processName,
            port,
            processes: 1
          });
        });
      });
    }
  });
}

async function intelligentPortCheck() {
  console.log('🔍 Checking what\'s running on our ports...');
  
  const results = [];
  
  for (const config of PORTS_TO_CHECK) {
    const processInfo = await getProcessInfo(config.port);
    
    if (processInfo) {
      let isHealthy = false;
      let shouldKill = false;
      
      // Check if it's a healthy service
      if (config.healthCheck) {
        isHealthy = await checkServiceHealth(config.healthCheck);
        console.log(`🏥 ${config.name} health check: ${isHealthy ? '✅ Healthy' : '❌ Unhealthy'}`);
      }
      
      // Determine if we should kill it
      if (config.name === 'Python Backend' && isHealthy) {
        console.log(`✅ ${config.name} is running and healthy - keeping it alive`);
        shouldKill = false;
      } else if (config.name === 'Metro Bundler') {
        // Check if it's our Metro or someone else's
        if (processInfo.name.toLowerCase().includes('node')) {
          console.log(`🤔 ${config.name} detected - will restart for clean state`);
          shouldKill = true;
        }
      } else {
        console.log(`⚠️ ${config.name} found but may need restart`);
        shouldKill = true;
      }
      
      results.push({
        ...config,
        ...processInfo,
        isHealthy,
        shouldKill
      });
    } else {
      console.log(`✅ Port ${config.port} (${config.name}) is free`);
    }
  }
  
  return results;
}

async function smartKillPort(portInfo) {
  return new Promise((resolve) => {
    const isWindows = os.platform() === 'win32';
    
    console.log(`🔪 Killing ${portInfo.name} (PID: ${portInfo.pid}) on port ${portInfo.port}`);
    
    if (isWindows) {
      exec(`taskkill /F /PID ${portInfo.pid}`, (error) => {
        if (!error) {
          console.log(`✅ Successfully killed ${portInfo.name}`);
        } else {
          console.log(`❌ Failed to kill ${portInfo.name}: ${error.message}`);
        }
        resolve();
      });
    } else {
      exec(`kill -9 ${portInfo.pid}`, (error) => {
        if (!error) {
          console.log(`✅ Successfully killed ${portInfo.name}`);
        } else {
          console.log(`❌ Failed to kill ${portInfo.name}: ${error.message}`);
        }
        resolve();
      });
    }
  });
}

async function cleanup() {
  console.log('🧹 Intelligent port cleanup starting...');
  
  const runningServices = await intelligentPortCheck();
  
  if (runningServices.length === 0) {
    console.log('✨ All ports are clean - nothing to do!');
    return;
  }
  
  const servicesToKill = runningServices.filter(service => service.shouldKill);
  
  if (servicesToKill.length === 0) {
    console.log('✅ All running services are healthy and should stay running');
    return;
  }
  
  console.log(`🎯 Found ${servicesToKill.length} services that need to be restarted:`);
  servicesToKill.forEach(service => {
    console.log(`  - ${service.name} (PID: ${service.pid}) on port ${service.port}`);
  });
  
  const promises = servicesToKill.map(service => smartKillPort(service));
  await Promise.all(promises);
  
  console.log('✨ Intelligent cleanup complete!');
}

// Legacy function for backward compatibility
async function killPort(port) {
  const processInfo = await getProcessInfo(port);
  if (processInfo) {
    await smartKillPort({ ...processInfo, name: `Port ${port}`, shouldKill: true });
  }
}

// Handle different exit scenarios
process.on('SIGINT', async () => {
  console.log('\n🛑 Received SIGINT, cleaning up...');
  await cleanup();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n🛑 Received SIGTERM, cleaning up...');
  await cleanup();
  process.exit(0);
});

process.on('exit', () => {
  console.log('👋 Process exiting...');
});

// If called directly, run cleanup
if (require.main === module) {
  cleanup().then(() => {
    console.log('🎉 Manual cleanup completed!');
    process.exit(0);
  });
}

module.exports = { 
  cleanup, 
  killPort, 
  intelligentPortCheck, 
  getProcessInfo,
  checkServiceHealth 
};
