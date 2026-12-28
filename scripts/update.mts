// Sends what's new to phones that already have the app: npm run update "What changed"
// Only an app built from the same native code can take it, so this first checks that there is one.
import { execFileSync } from 'node:child_process';

const eas = ['eas-cli@latest'];
const run = (args: string[], show: boolean) => {
  try {
    return execFileSync('npx', args, { encoding: 'utf8', stdio: show ? 'inherit' : ['ignore', 'pipe', 'inherit'] });
  } catch {
    process.exit(1); // It has already said what went wrong.
  }
};
const read = (args: string[]) => {
  const text = run(args, false);
  return JSON.parse(text.slice(text.search(/[[{]/)));
};

const message = process.argv.slice(2).join(' ').trim();
if (!message) {
  console.error('Say what changed: npm run update "Faster food search"');
  process.exit(1);
}

const { runtimeVersion } = read(['expo-updates', 'runtimeversion:resolve', '--platform', 'android']);
const builds = read([...eas, 'build:list', '--platform', 'android', '--channel', 'production', '--status', 'finished', '--runtime-version', runtimeVersion, '--limit', '1', '--json', '--non-interactive']);
if (!builds.length) {
  console.error('\nNo installed app can take this update, because its native code has changed (a new library, permission, icon, exercise picture or Expo version).');
  console.error('Build a new app file and share that instead: npx eas-cli@latest build --platform android --profile preview');
  process.exit(1);
}

// The preview environment, as for the app file. It holds none of the server's secrets.
run([...eas, 'update', '--channel', 'production', '--environment', 'preview', '--platform', 'android', '--message', message, '--non-interactive'], true);
