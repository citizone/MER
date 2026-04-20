#!/usr/bin/env node

const { spawn } = require('child_process');
const path = require('path');

const port = process.env.PORT || 8088;
const distPath = path.join(__dirname, 'dist');

console.log(`Starting admin server on port ${port}`);
console.log(`Serving from: ${distPath}`);

const server = spawn('serve', ['-s', distPath, '-l', port], {
  stdio: 'inherit',
  env: {
    ...process.env
  }
});

server.on('error', (err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

server.on('close', (code) => {
  console.log(`Server process exited with code ${code}`);
  process.exit(code);
});

process.on('SIGTERM', () => {
  server.kill('SIGTERM');
});

process.on('SIGINT', () => {
  server.kill('SIGINT');
});
