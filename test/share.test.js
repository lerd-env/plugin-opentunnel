const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const SHARE = path.join(__dirname, '..', 'bin', 'share');

// A fake opentunnel logs every call and answers `route add` the way the real
// CLI documents it, or with whatever ADD sets.
function scratch(t, add = 'echo "Added route r4nd0m → $3"; echo "https://r4nd0m.abc123.opentunnel.xyz"') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ot-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const bin = path.join(root, 'bin');
  const data = path.join(root, 'data');
  const log = path.join(root, 'calls');
  fs.mkdirSync(bin);
  fs.mkdirSync(data);
  fs.writeFileSync(
    path.join(bin, 'opentunnel'),
    `#!/bin/sh\necho "$*" >> ${log}\nif [ "$2" = add ]; then ${add}; fi\n`,
    { mode: 0o755 }
  );
  const env = { PATH: `${bin}:/usr/bin:/bin`, LERD_PLUGIN_DATA: data, LERD_SITE: 'acme', LERD_PORT: '41234' };
  return { data, env, calls: () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '') };
}

// Runs the script in a group of its own, as lerd does, and resolves with the
// first line that announces a URL, or with how it ended.
function start(t, env) {
  const child = spawn(SHARE, { env, detached: true });
  // A failed assertion must not leave the share running and the test hanging.
  t.after(() => {
    try { process.kill(-child.pid, 'SIGKILL'); } catch {}
  });
  let out = '';
  let err = '';
  const ended = new Promise((r) => child.on('exit', (code) => r({ code, out, err })));
  const announced = new Promise((resolve) => {
    child.stdout.on('data', (d) => {
      out += d;
      const line = out.split('\n').find((l) => l.startsWith('{'));
      if (line) resolve(JSON.parse(line).lerd_url);
    });
    child.stderr.on('data', (d) => (err += d));
    ended.then(() => resolve(null));
  });
  return { child, announced, ended };
}

test('announces the route URL and removes the route when lerd stops it', async (t) => {
  const s = scratch(t);
  const { child, announced, ended } = start(t, s.env);
  assert.equal(await announced, 'https://r4nd0m.abc123.opentunnel.xyz');
  assert.match(s.calls(), /^route add 127\.0\.0\.1:41234$/m);
  assert.equal(fs.readFileSync(path.join(s.data, 'acme.route'), 'utf8').trim(), 'r4nd0m');

  process.kill(-child.pid, 'SIGTERM');
  const { code } = await ended;
  assert.equal(code, 0);
  assert.match(s.calls(), /^route remove r4nd0m$/m);
  assert.ok(!fs.existsSync(path.join(s.data, 'acme.route')), 'the record of the route goes with it');
});

test('first removes a route a killed share left behind', async (t) => {
  const s = scratch(t);
  fs.writeFileSync(path.join(s.data, 'acme.route'), 'stale1\n');
  const { child, announced, ended } = start(t, s.env);
  await announced;
  const calls = s.calls().trim().split('\n');
  assert.deepEqual(calls.slice(0, 2), ['route remove stale1', 'route add 127.0.0.1:41234']);
  process.kill(-child.pid, 'SIGTERM');
  await ended;
});

test("a failed route add fails the share with opentunnel's own words", async (t) => {
  const s = scratch(t, 'echo "error: could not reach opentunnel.xyz" >&2; exit 1');
  const { ended } = start(t, s.env);
  const { code, out, err } = await ended;
  assert.equal(code, 1);
  assert.match(err, /could not reach opentunnel\.xyz/);
  assert.doesNotMatch(out, /lerd_url/);
});

test('output it cannot read fails the share and takes back the route', async (t) => {
  const s = scratch(t, 'echo "Added route r4nd0m → $3"; echo "tunnel pending"');
  const { ended } = start(t, s.env);
  const { code, err } = await ended;
  assert.equal(code, 1);
  assert.match(err, /did not report/);
  assert.match(s.calls(), /^route remove r4nd0m$/m);
  assert.ok(!fs.existsSync(path.join(s.data, 'acme.route')));
});

test('a route name option names the route, with {site} filled in', async (t) => {
  const s = scratch(t, 'echo "Added route $5 → $3"; echo "https://$5.abc123.opentunnel.xyz"');
  const { child, announced, ended } = start(t, { ...s.env, LERD_OPTION_ROUTE_NAME: '{site}-demo' });
  assert.equal(await announced, 'https://acme-demo.abc123.opentunnel.xyz');
  assert.match(s.calls(), /^route add 127\.0\.0\.1:41234 --name acme-demo$/m);
  process.kill(-child.pid, 'SIGTERM');
  await ended;
  assert.match(s.calls(), /^route remove acme-demo$/m);
});
