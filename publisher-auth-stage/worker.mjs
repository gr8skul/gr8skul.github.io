const sessionAge = 30 * 86400;
const oauthAge = 600;
const sessionCookie = '__Host-gr8session';
const oauthCookie = '__Host-gr8oauth';
const scopes = ['openid', 'email', 'profile', ...['upload', 'readonly', 'force-ssl']
  .map(scope => 'https://www.googleapis.com/auth/youtube.' + scope)];
const encoder = new TextEncoder();
const decoder = new TextDecoder();

const now = () => Math.floor(Date.now() / 1000);
const base64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const unbase64 = value => Uint8Array.from(atob(value), c => c.charCodeAt(0));
const base64url = bytes => base64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const randomToken = () => base64url(crypto.getRandomValues(new Uint8Array(32)));
const hash = async value => base64url(await crypto.subtle.digest('SHA-256', encoder.encode(value)));

async function encryptionKey(env) {
  const bytes = unbase64(env.TOKEN_ENCRYPTION_KEY);
  if (bytes.length !== 32) throw new Error('Invalid encryption key');
  return crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

async function encrypt(value, env, context) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    {name: 'AES-GCM', iv, additionalData: encoder.encode(context)},
    await encryptionKey(env), encoder.encode(value)
  );
  return [base64(encrypted), base64(iv)];
}

async function decrypt(value, iv, env, context) {
  return decoder.decode(await crypto.subtle.decrypt(
    {name: 'AES-GCM', iv: unbase64(iv), additionalData: encoder.encode(context)},
    await encryptionKey(env), unbase64(value)
  ));
}

function cookie(request, name) {
  const entry = (request.headers.get('Cookie') || '').split(';').map(value => value.trim())
    .find(value => value.startsWith(name + '='));
  return entry?.slice(name.length + 1) || '';
}

function setCookie(name, value, age) {
  return [name + '=' + value, 'Path=/', 'Max-Age=' + age, 'Secure', 'HttpOnly', 'SameSite=Lax'].join('; ');
}

function respond(data, status = 200, cookies = [], location) {
  const headers = new Headers({'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer'});
  if (location) headers.set('Location', location);
  else headers.set('Content-Type', 'application/json');
  for (const value of cookies) headers.append('Set-Cookie', value);
  return new Response(data === null ? null : JSON.stringify(data), {status, headers});
}

async function googleToken(env, parameters) {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: {'Content-Type': 'application/x-www-form-urlencoded'},
    body: new URLSearchParams({client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET, ...parameters})
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error('Google authorization failed'), {googleCode: data.error});
  return data;
}

async function googleGet(url, token) {
  const response = await fetch(url, {headers: {Authorization: 'Bearer ' + token}});
  if (!response.ok) throw new Error('Google account lookup failed');
  return response.json();
}

async function getSession(request, env) {
  const token = cookie(request, sessionCookie);
  if (!token || token.length > 128) return null;
  return env.DB.prepare(
    'SELECT s.session_hash, s.user_id, u.email, u.display_name FROM sessions s ' +
    'JOIN users u ON u.id = s.user_id WHERE s.session_hash = ? AND s.expires_at > ?'
  ).bind(await hash(token), now()).first();
}

function getConnection(env, userId) {
  return env.DB.prepare('SELECT * FROM youtube_connections WHERE user_id = ?').bind(userId).first();
}

async function startAuthorization(env, origin) {
  const state = randomToken(), browserNonce = randomToken(), verifier = randomToken();
  const stateHash = await hash(state);
  const [protectedVerifier, iv] = await encrypt(verifier, env, 'oauth:' + stateHash);
  await env.DB.prepare('DELETE FROM oauth_states WHERE expires_at <= ?').bind(now()).run();
  await env.DB.prepare(
    'INSERT INTO oauth_states (state_hash, browser_nonce_hash, pkce_verifier_encrypted, encryption_iv, expires_at) ' +
    'VALUES (?, ?, ?, ?, ?)'
  ).bind(stateHash, await hash(browserNonce), protectedVerifier, iv, now() + oauthAge).run();
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: origin + '/api/auth/callback', response_type: 'code', scope: scopes.join(' '),
    access_type: 'offline', prompt: 'consent select_account', state,
    code_challenge: await hash(verifier), code_challenge_method: 'S256'}).toString();
  return respond(null, 302, [setCookie(oauthCookie, browserNonce, oauthAge)], url.href);
}

async function authorizationCallback(request, env, origin) {
  const {searchParams} = new URL(request.url);
  const state = searchParams.get('state'), code = searchParams.get('code');
  const browserNonce = cookie(request, oauthCookie);
  if (!state || state.length > 128 || !code || !browserNonce || browserNonce.length > 128) {
    return respond({error: 'Authorization incomplete'}, 400);
  }

  const stateHash = await hash(state);
  const record = await env.DB.prepare(
    'DELETE FROM oauth_states WHERE state_hash = ? AND browser_nonce_hash = ? AND expires_at > ? RETURNING *'
  ).bind(stateHash, await hash(browserNonce), now()).first();
  if (!record) return respond({error: 'Authorization expired or invalid'}, 400);
  const verifier = await decrypt(record.pkce_verifier_encrypted, record.encryption_iv, env, 'oauth:' + stateHash);
  const tokens = await googleToken(env, {code, code_verifier: verifier,
    redirect_uri: origin + '/api/auth/callback', grant_type: 'authorization_code'});
  const granted = new Set((tokens.scope || '').split(' '));
  if (scopes.slice(3).some(scope => !granted.has(scope))) {
    return respond({error: 'Required YouTube permissions were not granted'}, 403);
  }
  if (!tokens.refresh_token) return respond({error: 'Google did not provide persistent authorization. Please reconnect.'}, 400);

  const profile = await googleGet('https://openidconnect.googleapis.com/v1/userinfo', tokens.access_token);
  if (!profile.sub || profile.email_verified !== true) return respond({error: 'Google identity could not be verified'}, 403);
  const channels = await googleGet('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', tokens.access_token);
  if (channels.items?.length !== 1 || channels.nextPageToken || !channels.items[0]?.id) {
    return respond({error: 'Exactly one YouTube channel must be selected'}, 400);
  }
  const channel = channels.items[0];
  const user = await env.DB.prepare(
    'INSERT INTO users (id, google_subject, email, display_name) VALUES (?, ?, ?, ?) ' +
    'ON CONFLICT(google_subject) DO UPDATE SET email = excluded.email, display_name = excluded.display_name, ' +
    'updated_at = unixepoch() RETURNING id'
  ).bind(crypto.randomUUID(), profile.sub, profile.email || null, profile.name || null).first();
  const [protectedToken, iv] = await encrypt(tokens.refresh_token, env, 'youtube:' + user.id + ':' + channel.id);
  const connection = await env.DB.prepare(
    'INSERT INTO youtube_connections (id, user_id, channel_id, channel_title, refresh_token_encrypted, encryption_iv, granted_scopes) ' +
    'VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET channel_title = excluded.channel_title, ' +
    'refresh_token_encrypted = excluded.refresh_token_encrypted, encryption_iv = excluded.encryption_iv, ' +
    'granted_scopes = excluded.granted_scopes, updated_at = unixepoch() ' +
    'WHERE youtube_connections.channel_id = excluded.channel_id RETURNING id'
  ).bind(crypto.randomUUID(), user.id, channel.id, channel.snippet?.title || '', protectedToken, iv, tokens.scope).first();
  if (!connection) return respond({error: 'Disconnect the existing channel before switching channels'}, 409);

  const session = randomToken();
  const oldSession = cookie(request, sessionCookie);
  const statements = [env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now())];
  if (oldSession && oldSession.length <= 128) {
    statements.push(env.DB.prepare('DELETE FROM sessions WHERE session_hash = ?').bind(await hash(oldSession)));
  }
  statements.push(env.DB.prepare('INSERT INTO sessions (session_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(await hash(session), user.id, now() + sessionAge));
  await env.DB.batch(statements);
  return respond(null, 302, [setCookie(sessionCookie, session, sessionAge), setCookie(oauthCookie, '', 0)],
    origin + '/publisher-stage/connected.html');
}

async function accessToken(request, env) {
  const session = await getSession(request, env);
  if (!session) return respond({connected: false}, 401);
  const connection = await getConnection(env, session.user_id);
  if (!connection) return respond({connected: false}, 401);
  const context = 'youtube:' + session.user_id + ':' + connection.channel_id;
  const refreshToken = await decrypt(connection.refresh_token_encrypted, connection.encryption_iv, env, context);
  let tokens;
  try {
    tokens = await googleToken(env, {refresh_token: refreshToken, grant_type: 'refresh_token'});
  } catch (error) {
    if (error.googleCode === 'invalid_grant') return respond({connected: false, reconnect_required: true}, 401);
    throw error;
  }
  if (tokens.refresh_token) {
    const [value, iv] = await encrypt(tokens.refresh_token, env, context);
    await env.DB.prepare('UPDATE youtube_connections SET refresh_token_encrypted = ?, encryption_iv = ?, ' +
      'updated_at = unixepoch() WHERE id = ? AND refresh_token_encrypted = ?')
      .bind(value, iv, connection.id, connection.refresh_token_encrypted).run();
  }
  const stillActive = await getSession(request, env);
  if (!stillActive || stillActive.user_id !== session.user_id) return respond({connected: false}, 401);
  return respond({connected: true, account_id: session.user_id, access_token: tokens.access_token,
    expires_in: tokens.expires_in, channel_id: connection.channel_id, channel_title: connection.channel_title});
}

async function status(request, env) {
  const session = await getSession(request, env);
  if (!session) return respond({connected: false});
  const connection = await getConnection(env, session.user_id);
  return respond({connected: Boolean(connection), account_id: session.user_id,
    channel_id: connection?.channel_id || null, channel_title: connection?.channel_title || null});
}

async function logout(request, env) {
  const session = await getSession(request, env);
  if (session) await env.DB.prepare('DELETE FROM sessions WHERE session_hash = ?').bind(session.session_hash).run();
  return respond({connected: false}, 200, [setCookie(sessionCookie, '', 0)]);
}

async function disconnect(request, env) {
  const session = await getSession(request, env);
  if (!session) return respond({error: 'Not signed in'}, 401);
  const connection = await getConnection(env, session.user_id);
  if (connection) {
    const token = await decrypt(connection.refresh_token_encrypted, connection.encryption_iv,
      env, 'youtube:' + session.user_id + ':' + connection.channel_id);
    const response = await fetch('https://oauth2.googleapis.com/revoke', {method: 'POST',
      headers: {'Content-Type': 'application/x-www-form-urlencoded'}, body: new URLSearchParams({token})});
    if (!response.ok) return respond({error: 'Google revocation failed. Please retry.'}, 502);
  }
  await env.DB.batch([
    env.DB.prepare('DELETE FROM youtube_connections WHERE user_id = ?').bind(session.user_id),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(session.user_id)
  ]);
  return respond({connected: false}, 200, [setCookie(sessionCookie, '', 0)]);
}

function stageOrigin(env) {
  const url = new URL(env.PUBLISHER_STAGE_ORIGIN);
  if (url.origin !== env.PUBLISHER_STAGE_ORIGIN || url.protocol !== 'https:' ||
    ['gr8skul.com', 'www.gr8skul.com', 'gr8skul.github.io', 'gr8skul-publisher.pages.dev'].includes(url.hostname)) {
    throw new Error('A separate HTTPS staging origin is required');
  }
  return url.origin;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.origin !== 'https://publisher-auth.internal') return respond({error: 'Not found'}, 404);
    try {
      const origin = stageOrigin(env);
      if (request.method === 'POST' &&
        (request.headers.get('Origin') !== origin || request.headers.get('X-GR8SKUL-Request') !== '1')) {
        return respond({error: 'Request rejected'}, 403);
      }
      switch (request.method + ' ' + url.pathname) {
        case 'GET /api/auth/start': return await startAuthorization(env, origin);
        case 'GET /api/auth/callback': return await authorizationCallback(request, env, origin);
        case 'GET /api/auth/status': return await status(request, env);
        case 'POST /api/auth/token': return await accessToken(request, env);
        case 'POST /api/auth/logout': return await logout(request, env);
        case 'POST /api/auth/disconnect': return await disconnect(request, env);
        default: return respond({error: 'Not found'}, 404);
      }
    } catch {
      return respond({error: 'Authorization service temporarily unavailable'}, 500);
    }
  }
};
