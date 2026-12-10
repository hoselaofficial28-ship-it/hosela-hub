import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const backend = readFileSync(new URL('../app/js/real-backend.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8');
const app = readFileSync(new URL('../app/js/app.js', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../app/sw.js', import.meta.url), 'utf8');

assert.match(backend, /email not confirmed/i);
assert.match(backend, /konfirmasi email Supabase masih aktif/);
// Versi mengikuti APP_VERSION di app.js (jangan di-hardcode supaya tidak perlu diubah tiap rilis).
const VERSI_APP = /APP_VERSION = '([^']+)'/.exec(app)[1];
assert.match(html, new RegExp('css/style\\.css\\?v=' + VERSI_APP));
assert.match(html, new RegExp('js/app\\.js\\?v=' + VERSI_APP));
assert.match(app, new RegExp("APP_VERSION = '" + VERSI_APP + "'"));
assert.match(sw, new RegExp("APP_VERSION = '" + VERSI_APP + "'"));
assert.match(html, /family=Manrope:wght@400;500;600;700;800/);
assert.doesNotMatch(html, /Plus\+Jakarta\+Sans/);

const calls = [];
const context = {
  window: { sb: {
    rpc: async (name, args) => {
      calls.push(['rpc', name, args]);
      if (name === 'resolve_login_email') return { data: 'rizalriayadi18@gmail.com' };
      if (name === 'get_my_profile') return { data: { id: 'user-1', nama: 'Rizal', bagian: 'Gudang', jabatan: 'Admin Packing', status: 'AKTIF' } };
      throw new Error('RPC tidak dikenal: ' + name);
    },
    auth: {
      signInWithPassword: async (input) => {
        calls.push(['signIn', input.email]);
        return { data: { session: { access_token: 'test-only' } } };
      }
    }
  } },
  console
};
vm.runInNewContext(backend, context);
assert.equal((await context.window.realBackend('validateLogin', ['rizalriayadi18@gmail.com', 'sandi-uji'])).success, true);
assert.deepEqual(calls.map((entry) => entry[0] + ':' + entry[1]), ['signIn:rizalriayadi18@gmail.com', 'rpc:get_my_profile']);
calls.length = 0;
assert.equal((await context.window.realBackend('validateLogin', ['Rizal', 'sandi-uji'])).success, true);
assert.deepEqual(calls.map((entry) => entry[0] + ':' + entry[1]), ['rpc:resolve_login_email', 'signIn:rizalriayadi18@gmail.com', 'rpc:get_my_profile']);

console.log('login email confirmation handling: ok');
