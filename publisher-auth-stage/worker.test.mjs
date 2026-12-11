import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import worker from './worker.mjs';

const sqlite = new DatabaseSync(':memory:');
sqlite.exec(await readFile(new URL('./migrations/0001_initial.sql', import.meta.url), 'utf8'));
const DB = {
  prepare(sql) {
    return {bind(...input) {
      return {first: async () => sqlite.prepare(sql).get(...input),
        run: async () => sqlite.prepare(sql).run(...input)};
    }};
  },
  async batch(statements) {
    sqlite.exec('BEGIN');
    try {
      for (const statement of statements) await statement.run();
      sqlite.exec('COMMIT');
    } catch (error) {
      sqlite.exec('ROLLBACK');
      throw error;
    }
  }
};
const origin = 'https://publisher-staging.example';
const env = {DB, PUBLISHER_STAGE_ORIGIN: origin, GOOGLE_CLIENT_ID: 'fixture-client',
  GOOGLE_CLIENT_SECRET: 'fixture-only', TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64')};
const codes = new Map();
const refreshed = [];
globalThis.fetch = async (url, options) => {
  if (url === 'https://oauth2.googleapis.com/token') {
    const body = options.body;
    assert.equal(body.get('client_id'), env.GOOGLE_CLIENT_ID);
    if (body.get('grant_type') === 'authorization_code') {
      const pending = codes.get(body.get('code'));
      assert(pending);
      assert.equal(body.get('redirect_uri'), origin + '/api/auth/callback');
      const actual = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body.get('code_verifier')));
      assert.equal(Buffer.from(actual).toString('base64url'), pending.challenge);
      return Response.json({access_token: pending.user, refresh_token: 'refresh-' + pending.user, scope: pending.scope});
    }
    const token = body.get('refresh_token');
    refreshed.push(token);
    return Response.json({access_token: 'new-' + token, expires_in: 3600});
  }
  if (url === 'https://openidconnect.googleapis.com/v1/userinfo') {
    const sub = options.headers.Authorization.slice(7);
    return Response.json({sub, email_verified: true, name: sub});
  }
  if (url.startsWith('https://www.googleapis.com/youtube/v3/channels?')) {
    return Response.json({items: [{id: 'same-brand-channel', snippet: {title: 'Test channel'}}]});
  }
  if (url === 'https://oauth2.googleapis.com/revoke') {
    assert.equal(options.body.get('token'), 'refresh-b');
    return new Response(null, {status: 200});
  }
  throw new Error('Unexpected outgoing request: ' + url);
};

function call(path, {cookie = '', write = false, site = origin, host = 'https://publisher-auth.internal'} = {}) {
  const headers = {Cookie: cookie};
  if (write) Object.assign(headers, {Origin: site, 'X-GR8SKUL-Request': '1'});
  return worker.fetch(new Request(host + '/api/auth/' + path, {method: write ? 'POST' : 'GET', headers}), env);
}

async function signIn(user, previous = '') {
  const start = await call('start');
  assert.equal(start.status, 302);
  const authorization = new URL(start.headers.get('Location'));
  assert.equal(authorization.origin, 'https://accounts.google.com');
  assert.equal(authorization.searchParams.get('code_challenge_method'), 'S256');
  const [oauth] = start.headers.getSetCookie();
  assert.match(oauth, /Secure; HttpOnly; SameSite=Lax/);
  codes.set(user, {user, scope: authorization.searchParams.get('scope'),
    challenge: authorization.searchParams.get('code_challenge')});
  const callback = 'callback?' + new URLSearchParams({state: authorization.searchParams.get('state'), code: user});
  assert.equal((await call(callback, {cookie: '__Host-gr8oauth=wrong'})).status, 400);
  const cookies = oauth.split(';')[0] + (previous ? '; ' + previous : '');
  const result = await call(callback, {cookie: cookies});
  assert.equal(result.status, 302);
  assert.equal(result.headers.get('Location'), origin + '/publisher-stage/connected.html');
  assert.equal((await call(callback, {cookie: cookies})).status, 400);
  const [session] = result.headers.getSetCookie();
  assert.match(session, /^__Host-gr8session=.*; Path=\/; Max-Age=2592000; Secure; HttpOnly; SameSite=Lax$/);
  return session.split(';')[0];
}

const originalA = await signIn('a');
const switchedB = await signIn('b', originalA);
assert.equal((await (await call('status', {cookie: originalA})).json()).connected, false);
const activeA = await signIn('a');
const a = await (await call('status', {cookie: activeA})).json();
const b = await (await call('status', {cookie: switchedB})).json();
assert.notEqual(a.account_id, b.account_id);
assert.equal(a.channel_id, b.channel_id);
for (const [cookie, owner, expected] of [[activeA, a, 'a'], [switchedB, b, 'b']]) {
  const response = await call('token', {cookie, write: true});
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const token = await response.json();
  assert.equal(token.account_id, owner.account_id);
  assert.equal(token.access_token, 'new-refresh-' + expected);
  assert(!('refresh_token' in token));
}
assert.deepEqual(refreshed, ['refresh-a', 'refresh-b']);
assert.equal((await call('token', {cookie: activeA, write: true, site: 'https://wrong.example'})).status, 403);
assert.equal((await call('status', {cookie: activeA, host: 'https://wrong.example'})).status, 404);
await call('disconnect', {cookie: switchedB, write: true});
assert.equal((await (await call('status', {cookie: activeA})).json()).account_id, a.account_id);
assert.equal((await call('token', {cookie: switchedB, write: true})).status, 401);
await call('logout', {cookie: activeA, write: true});
assert.equal((await call('token', {cookie: activeA, write: true})).status, 401);
assert.equal(sqlite.prepare('SELECT count(*) AS total FROM sessions').get().total, 0);
assert.equal(sqlite.prepare('SELECT count(*) AS total FROM youtube_connections').get().total, 1);
assert.notEqual(sqlite.prepare('SELECT refresh_token_encrypted FROM youtube_connections').get().refresh_token_encrypted, 'refresh-a');
console.log('Staging Worker checks passed: PKCE, browser-bound single-use state, session rotation, two-account token isolation, sign-out, disconnect, and cookie attributes.');
