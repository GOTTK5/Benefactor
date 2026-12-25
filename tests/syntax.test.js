// Every server, script and page file must at least parse. (src/server.js isn't loaded by any other
// test, so a typo there only showed up when the app failed to start on Render.)
const test = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('child_process');
const path = require('path');

const root = path.join(__dirname, '..');
const files = execFileSync('git', ['ls-files', 'src/*.js', 'scripts/*.js', 'public/static/*.js'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);

test('every JavaScript file parses', () => {
  assert.ok(files.includes('src/server.js'));
  for (const f of files) {
    try {
      execFileSync(process.execPath, ['--check', path.join(root, f)], { stdio: 'pipe' });
    } catch (err) {
      assert.fail(`${f} does not parse:\n${String(err.stderr).split('\n').slice(0, 5).join('\n')}`);
    }
  }
});
