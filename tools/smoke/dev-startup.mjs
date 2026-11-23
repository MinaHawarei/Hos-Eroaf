import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const viteCli = path.join(root, 'node_modules/vite/bin/vite.js');
const child = spawn(process.execPath, [viteCli, '--host', '127.0.0.1', '--port', '0'], {
  cwd: root,
  env: { ...process.env, HOS_STARTUP_SMOKE: '1' },
  detached: process.platform !== 'win32',
  stdio: ['ignore', 'pipe', 'pipe'],
});

let output = '';
let settled = false;
let timer;

const stop = () => {
  if (child.exitCode !== null || child.signalCode !== null) return;
  if (process.platform !== 'win32') {
    try { process.kill(-child.pid, 'SIGTERM'); } catch { child.kill('SIGTERM'); }
  } else {
    child.kill('SIGTERM');
  }
};

const finish = (error) => {
  if (settled) return;
  settled = true;
  clearTimeout(timer);
  stop();
  if (error) {
    process.stderr.write(`${error.message}\n\n${output.slice(-12000)}`);
    process.exitCode = 1;
  } else {
    process.stdout.write(`${output.match(/STARTUP_SMOKE_OK .*/)?.[0]}\n`);
  }
};

child.stdout.on('data', (chunk) => {
  output = (output + chunk.toString()).slice(-30000);
  if (/file watcher error|ENOSPC/i.test(output)) finish(new Error('Vite exhausted the file watcher limit during startup'));
  if (output.includes('STARTUP_SMOKE_OK ')) finish();
  if (output.includes('STARTUP_SMOKE_FAILED')) finish(new Error('Electron startup smoke failed'));
});
child.stderr.on('data', (chunk) => {
  output = (output + chunk.toString()).slice(-30000);
  if (output.includes('STARTUP_SMOKE_FAILED')) finish(new Error('Electron startup smoke failed'));
});
child.on('error', (error) => finish(error));
child.on('exit', (code, signal) => {
  if (!settled) finish(new Error(`Vite/Electron exited before startup completed (code=${code}, signal=${signal})`));
});
timer = setTimeout(() => finish(new Error('Timed out waiting for the Electron startup smoke marker')), 45000);
