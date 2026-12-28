// Christmas Village Live V29, hosted pilot. Server checkout disabled.
// npm ci && npm start. Use one instance. See START-HERE.txt in the kit.
'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  http = require('node:http'),
  { randomBytes, createHash } = require('node:crypto'),
  { Server } = require('socket.io');
const serveSkate = require('./skate/game.cjs');
const serveTruck = require('./truck/game.cjs');
const serveWater = require('./water/game.cjs');
const env = process.env,
  port = Number(env.PORT || 8431);
const origin = new URL(env.PUBLIC_ORIGIN || env.RENDER_EXTERNAL_URL || 'http://localhost:' + port).origin;
const useFB = !!(env.FB_APP_ID && env.FB_APP_SECRET && origin.startsWith('https://'));
const version = env.FB_VERSION || 'v27.0',
  redirect = origin + '/auth/callback';
const dataRoot=path.resolve(env.VILLAGE_DATA_DIR || path.join(__dirname,'.village-data'));
fs.mkdirSync(dataRoot,{recursive:true,mode:0o700});
// Only serve the public pages. Keep application code and storage private.
const home = fs.readFileSync(path.join(__dirname,'index.html'));
const raw = fs.readFileSync(path.join(__dirname,'christmas-village.html'),'utf8');
const webOrigins = new Set([origin,'https://www.gamepodu.com','https://gamepodu.com']);
if (env.RENDER_EXTERNAL_URL) webOrigins.add(new URL(env.RENDER_EXTERNAL_URL).origin);
const file = path.join(dataRoot, 'standings18.json');
let db = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
const league = villageLeague(),
  sessions = new Map(),
  pending = new Map();
const nonce = () => randomBytes(32).toString('hex');
const cookie = (r, key) =>
  String(r.headers.cookie || '')
    .split(/;\s*/)
    .find((v) => v.startsWith(key + '='))
    ?.slice(key.length + 1);
const who = (r) => {
  const user = sessions.get(cookie(r, '__Host-village'));
  return user?.until > Date.now() ? user : null;
};
setInterval(() => {
  for (const m of [sessions, pending]) for (const [k, v] of m) if (v.until < Date.now()) m.delete(k);
}, 60000).unref();
// Star Spotlight is separate from gifts and earned scores. Never accept an
// amount as paid from a player, browser redirect, or generic room message.
const crypto19 = require('node:crypto');
// Deliberately omit payment credentials in this pilot.
const keyId='', keySecret='', hookSecret='', cashMode='off';
const ledgerPath = path.join(dataRoot, 'spotlight-' + cashMode + '.json');
let orders = fs.existsSync(ledgerPath) ? JSON.parse(fs.readFileSync(ledgerPath, 'utf8')) : {};
const placing = new Set(),
  refunding = new Set(),
  throttle = new Map();
function persist19(ref, order) {
  const next = { ...orders, [ref]: order };
  fs.writeFileSync(ledgerPath + '.new', JSON.stringify(next), { mode: 0o600 });
  fs.renameSync(ledgerPath + '.new', ledgerPath);
  orders = next;
}
// Independent, fixed-duration wheel placement. Only a verified payment
// unlocks the public image. The client sends cropped RGB with no EXIF.
const wheelPrice = Number(env.WHEEL_PRICE_INR || 99);
if (!Number.isSafeInteger(wheelPrice) || wheelPrice < 1 || wheelPrice > 100000)
  throw Error('Invalid WHEEL_PRICE_INR');
const portraitLife = 86400000;
function activeWheel() {
  return Object.values(orders).find(
    (o) => o.product === 'wheel' && o.status === 'paid' && o.paidAt + portraitLife > Date.now(),
  );
}
function wheelPath(ref) {
  if (!/^spot_[a-f0-9]{26}$/.test(ref)) throw Error('Invalid image reference');
  return path.join(dataRoot, 'portrait-' + cashMode + '-' + ref + '.rgb');
}
function wheelError(cost) {
  if (cashMode === 'off' || cost !== wheelPrice) return 'Reopen the portrait to check the current price.';
  if (activeWheel()) return 'The wheel is already booked.';
  return '';
}
function addWheel(s, out) {
  const o = activeWheel();
  out.portrait = null;
  out.wheelPrice = wheelPrice;
  if (o)
    out.portrait = {
      name: o.name,
      id: o.ref,
      kind: o.social,
      url: o.profile,
      until: o.paidAt + portraitLife,
    };
  const last = Object.values(orders)
    .reverse()
    .find((v) => v.owner === s.data.person && v.product === 'wheel');
  if (last) out.wheelOrder = { ref: last.ref, status: last.status, rupees: last.rupees, expires: last.expires };
}
function receivePhoto(s) {
  // Keep standard room packet limits. At most one fixed-size crop per connection.
  s.on('wheel:chunk', (n, data) => {
    if (
      !s.data.person ||
      cashMode === 'off' ||
      !Buffer.isBuffer(data) ||
      data.length !== 24000 ||
      !Number.isInteger(n) ||
      n < 0 ||
      n > 15
    )
      return;
    if (!n) s.data.crop = { pixels: Buffer.alloc(384000), next: 0, deadline: Date.now() + 30000 };
    const c = s.data.crop;
    if (!c || c.next !== n || c.deadline < Date.now()) return;
    data.copy(c.pixels, n * 24000);
    c.next++;
  });
}
let previousPic = activeWheel()?.ref;
setInterval(() => {
  const next = activeWheel()?.ref;
  if (previousPic !== next) {
    previousPic = next;
    broadcastTables();
  }
}, 2000).unref();
function pruneImages() {
  for (const o of Object.values(orders)) {
    if (o.product !== 'wheel') {
      if (
        o.portrait29 &&
        (o.status === 'paid'
          ? leaders19()[0]?.ref !== o.ref
          : o.status !== 'open' || o.expires + portraitLife < Date.now())
      ) {
        try {
          fs.rmSync(spotFile29(o.portrait29), { force: true });
          persist19(o.ref, { ...o, portrait29: '' });
        } catch (e) {
          console.error('Spotlight image cleanup', e.message);
        }
      }
      continue;
    }
    if (o.removed) continue;
    const ended =
      o.status === 'paid'
        ? o.paidAt + portraitLife < Date.now()
        : o.status !== 'open' || o.expires + portraitLife < Date.now();
    if (ended)
      try {
        fs.rmSync(wheelPath(o.ref), { force: true });
        persist19(o.ref, { ...o, removed: true });
      } catch (e) {
        console.error('Portrait cleanup', e.message);
      }
  }
}
pruneImages();
setInterval(pruneImages, 600000).unref();

function leaders19() {
  const winners = Object.values(orders)
    .filter((o) => o.status === 'paid' && o.product !== 'wheel')
    .sort((a, b) => b.rupees - a.rupees);
  const seen = new Set();
  return winners
    .filter((o) => {
      if (seen.has(o.owner)) return false;
      seen.add(o.owner);
      return true;
    })
    .slice(0, 10);
}

// A Spotlight photo is a fixed 320 x 400 RGB crop. Only a verified leader's
// current revision is served. Replacement does not modify the winning bid.
function spotFile29(ref) {
  if (!/^spot_[a-f0-9]{26}-[a-f0-9]{16}$/.test(ref)) throw Error('Invalid portrait reference');
  return path.join(dataRoot, 'spotlight-portrait-' + cashMode + '-' + ref + '.rgb');
}
function writePhoto29(ref, pixels) {
  const key = ref + '-' + nonce().slice(0, 16);
  fs.writeFileSync(spotFile29(key), pixels, { mode: 0o600, flag: 'wx' });
  return key;
}
function crop29(s) {
  const c = s.data.spotCrop;
  s.data.spotCrop = null;
  if (!c || c.next !== 16 || c.until < Date.now()) return null;
  return c.pixels;
}
function receiveSpot29(s) {
  s.on('spotlight:chunk29', (n, data) => {
    if (
      cashMode === 'off' ||
      !s.data.person ||
      !Number.isInteger(n) ||
      n < 0 ||
      n >= 16 ||
      !Buffer.isBuffer(data) ||
      data.length !== 24000
    )
      return;
    if (n === 0) s.data.spotCrop = { pixels: Buffer.alloc(384000), next: 0, until: Date.now() + 30000 };
    const c = s.data.spotCrop;
    if (!c || n !== c.next || Date.now() > c.until) return;
    data.copy(c.pixels, n * 24000);
    c.next++;
  });
  s.on('spotlight:portrait29', (m, ack) => {
    if (typeof ack !== 'function') return;
    const lead = leaders19()[0];
    if (cashMode === 'off' || !lead || !s.data.person || lead.owner !== s.data.person || lead.ref !== m?.ref)
      return ack('Only the current leader can change this photo.');
    if (s.data.untilPhoto29 > Date.now()) return ack('Please wait a moment before changing the portrait.');
    const pixels = crop29(s);
    if (m.remove !== true && !pixels) return ack('Upload the portrait again.');
    let next = '';
    try {
      if (m.remove !== true) next = writePhoto29(lead.ref, pixels);
      persist19(lead.ref, { ...lead, portrait29: next });
    } catch {
      if (next) fs.rmSync(spotFile29(next), { force: true });
      return ack('Could not save the portrait.');
    }
    if (lead.portrait29)
      try {
        fs.rmSync(spotFile29(lead.portrait29), { force: true });
      } catch (e) {
        console.error(e.message);
      }
    s.data.untilPhoto29 = Date.now() + 1000;
    broadcastTables();
    ack('');
  });
}
function attachSpotlight(s, out) {
  const owner = s.data.person;
  out.cash = cashMode;
  addWheel(s, out);
  out.bid = leaders19().map((o, index) => ({
    portrait29: index === 0 ? o.portrait29 || '' : '',
    order29: index === 0 && owner === o.owner ? o.ref : '',
    name: o.name,
    value: o.rupees,
    self: owner === o.owner,
    links: db[o.owner]?.links || {},
  }));
  const last = Object.values(orders)
    .reverse()
    .find((o) => o.owner === owner && o.product !== 'wheel');
  if (last) out.purchase = { status: last.status, rupees: last.rupees, expires: last.expires, ref: last.ref };
  return out;
}
function broadcastTables() {
  previousPic = activeWheel()?.ref;
  for (const c of clients.values()) push(c);
}
async function razor(path, body, idempotency) {
  const headers = {
    Authorization: 'Basic ' + Buffer.from(keyId + ':' + keySecret).toString('base64'),
    'Content-Type': 'application/json',
  };
  if (idempotency) headers['X-Refund-Idempotency'] = idempotency;
  const response = await fetch('https://api.razorpay.com/v1/' + path, {
    method: body ? 'POST' : 'GET',
    headers,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(8500),
  });
  if (!response.ok) throw Error('Gateway HTTP ' + response.status);
  return response.json();
}
function spotError(owner, v) {
  const lead = leaders19()[0];
  if (cashMode === 'off') return 'Checkout is not configured on this host.';
  if (!Number.isSafeInteger(v) || v < 1 || v > 100000) return 'Use whole rupees from ₹1 to ₹1,00,000.';
  if (lead?.owner === owner) return 'You already hold the spotlight.';
  if (lead && v <= lead.rupees) return 'Someone raised the bid. Review the new price.';
  return '';
}
async function createSpot(s, name, m, ack) {
  const owner = s.data.person;
  if (!owner || typeof ack !== 'function') return;
  const v = m?.rupees,
    now = Date.now();
  const wheel = m?.product === 'wheel';
  if (m?.product && !wheel) return ack({ error: 'Unknown product' });
  const check = () => (wheel ? wheelError(v) : spotError(owner, v));
  const error = check();
  if (error || m?.mode !== cashMode) return ack({ error: error || 'Reopen the board to check payment mode.' });
  if (placing.has(owner)) return ack({ error: 'Preparing checkout…' });
  let profile, social, pixels, digest;
  if (!wheel && m.photo29 === true) {
    pixels = crop29(s);
    if (!pixels) return ack({ error: 'Portrait incomplete. Upload it again.' });
    digest = createHash('sha256').update(pixels).digest('hex');
  }
  if (wheel) {
    const crop = s.data.crop;
    s.data.crop = null;
    social = m.kind;
    if (!['ig', 'fb'].includes(social) || typeof m.url !== 'string' || !(profile = league.url(m.url, social)))
      return ack({ error: 'A valid Instagram or Facebook link is required.' });
    if (crop?.next !== 16 || crop.deadline < now)
      return ack({ error: 'Incomplete portrait. Please upload again.' });
    pixels = crop.pixels;
    digest = createHash('sha256').update(pixels).digest('hex');
  }
  const old = Object.values(orders).find(
    (o) =>
      (wheel
        ? o.product === 'wheel' && o.digest === digest && o.profile === profile
        : o.product !== 'wheel' && o.digest === digest) &&
      o.owner === owner &&
      o.status === 'open' &&
      o.expires > now &&
      o.rupees === v,
  );
  if (old) return ack({ url: old.url, ref: old.ref });
  const ip = s.handshake.address;
  if ((throttle.get(ip) || 0) > now) return ack({ error: 'Wait a few seconds and try again.' });
  placing.add(owner);
  throttle.set(ip, now + 3000);
  try {
    const ref = 'spot_' + nonce().slice(0, 26),
      expires = Math.floor(now / 1000) + 1200;
    const link = await razor('payment_links', {
      amount: v * 100,
      currency: 'INR',
      reference_id: ref,
      accept_partial: false,
      expire_by: expires,
      description: wheel
        ? 'Christmas Village · 24-hour Ferris wheel portrait'
        : 'Star Spotlight · Village billboard until outbid',
      notify: { sms: false, email: false },
      reminder_enable: false,
    });
    if (
      !link.id ||
      link.reference_id !== ref ||
      link.amount !== v * 100 ||
      link.currency !== 'INR' ||
      !/^https:\/\/(?:[\w-]+\.)*(?:razorpay\.com|rzp\.io|rzp\.to)\//.test(link.short_url)
    )
      throw Error('Unexpected payment link');
    const problem = check();
    if (problem) return ack({ error: problem });
    const order = {
      ref,
      owner,
      name: name.replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g, ''),
      rupees: v,
      link: link.id,
      url: link.short_url,
      expires: expires * 1000,
      status: 'open',
    };
    if (wheel) {
      Object.assign(order, { product: 'wheel', profile, social, digest });
      fs.writeFileSync(wheelPath(ref), pixels, { mode: 0o600, flag: 'wx' });
    }
    if (!wheel && pixels) {
      order.portrait29 = writePhoto29(ref, pixels);
      order.digest = digest;
    }
    try {
      persist19(ref, order);
    } catch (e) {
      if (wheel) fs.rmSync(wheelPath(ref), { force: true });
      if (order.portrait29) fs.rmSync(spotFile29(order.portrait29), { force: true });
      throw e;
    }
    ack({ url: link.short_url, ref });
    if (s.connected) push(s);
  } catch (e) {
    console.error('Spotlight checkout failed', e.message);
    ack({ error: 'Checkout unavailable. No bid was placed.' });
  } finally {
    placing.delete(owner);
  }
}
// A bid that loses before confirmation never buys a placement. Keep a durable
// refund job until Razorpay confirms it. Replays use the same payment and key.
async function refundStale(ref) {
  const order = orders[ref];
  if (!order || order.status !== 'refundDue' || refunding.has(ref)) return;
  refunding.add(ref);
  try {
    const refund = await razor(
      'payments/' + order.payment + '/refund',
      { amount: order.rupees * 100, speed: 'normal' },
      ref.replace('_', '-'),
    );
    if (orders[ref].status === 'refundDue' && refund.id && refund.payment_id === order.payment) {
      persist19(ref, {
        ...order,
        refund: refund.id,
        status:
          refund.status === 'processed'
            ? 'refunded'
            : refund.status === 'failed'
              ? 'refundReview'
              : 'refundPending',
      });
      broadcastTables();
    }
  } catch (e) {
    console.error('Pending Spotlight refund', ref, e.message);
  } finally {
    refunding.delete(ref);
  }
}
setInterval(() => {
  for (const [k, v] of throttle) if (v <= Date.now()) throttle.delete(k);
  if (cashMode !== 'off')
    for (const o of Object.values(orders)) if (o.status === 'refundDue') refundStale(o.ref);
}, 60000).unref();
async function cashWebhook(req, res) {
  const end = (code) => {
    res.writeHead(code);
    res.end();
  };
  if (cashMode === 'off' || req.method !== 'POST') return end(404);
  try {
    const chunks = [];
    let bytes = 0;
    for await (const chunk of req) {
      bytes += chunk.length;
      if (bytes > 262144) return end(413);
      chunks.push(chunk);
    }
    const raw = Buffer.concat(chunks),
      sig = req.headers['x-razorpay-signature'] || '';
    const digest = crypto19.createHmac('sha256', hookSecret).update(raw).digest();
    if (!/^[0-9a-f]{64}$/i.test(sig) || !crypto19.timingSafeEqual(digest, Buffer.from(sig, 'hex')))
      return end(401);
    const { event, payload } = JSON.parse(raw);
    if (event === 'refund.processed' || event === 'refund.failed') {
      const refund = payload?.refund?.entity;
      const o = Object.values(orders).find((o) => o.payment && o.payment === refund?.payment_id);
      if (o && o.status !== 'refunded' && refund.amount === o.rupees * 100) {
        persist19(o.ref, {
          ...o,
          status: event === 'refund.processed' ? 'refunded' : 'refundReview',
          refund: refund.id,
        });
        broadcastTables();
      }
      return end(200);
    }
    if (event !== 'payment_link.paid') return end(200);
    const link = payload?.payment_link?.entity,
      p = payload?.payment?.entity,
      ref = link?.reference_id;
    if (!Object.hasOwn(orders, ref)) return end(200);
    const o = orders[ref],
      amount = o.rupees * 100;
    if (o.status !== 'open') return end(200);
    if (
      link.id !== o.link ||
      link.status !== 'paid' ||
      link.currency !== 'INR' ||
      link.amount !== amount ||
      link.amount_paid !== amount ||
      !/^pay_[A-Za-z0-9]+$/.test(p?.id) ||
      p.amount !== amount ||
      p.currency !== 'INR' ||
      p.status !== 'captured' ||
      p.captured !== true
    )
      return end(400);
    // Independent lookup also ties the signed event to this key's account.
    const receipt = await razor('payments/' + p.id);
    if (
      receipt.id !== p.id ||
      receipt.currency !== 'INR' ||
      receipt.amount !== amount ||
      receipt.captured !== true ||
      receipt.status !== 'captured' ||
      receipt.amount_refunded !== 0 ||
      !p.order_id ||
      receipt.order_id !== p.order_id
    )
      return end(409);
    // No awaits between the final comparison and the single atomic commit.
    if (orders[ref].status !== 'open' || Object.values(orders).some((other) => other.payment === p.id))
      return end(200);
    const stale =
      o.product === 'wheel'
        ? !!activeWheel() || !fs.existsSync(wheelPath(ref))
        : !!spotError(o.owner, o.rupees);
    persist19(ref, { ...o, payment: p.id, paidAt: Date.now(), status: stale ? 'refundDue' : 'paid' });
    broadcastTables();
    end(200);
    if (stale) refundStale(ref);
  } catch (e) {
    console.error('Spotlight webhook', e.message);
    if (!res.headersSent) end(503);
  }
}

const server = http.createServer(async (req, res) => {
  if (req.url === '/webhooks/razorpay') return cashWebhook(req, res);
  if (!URL.canParse(req.url, origin)) {
    res.writeHead(400);
    return res.end();
  }
  const u = new URL(req.url, origin),
    q = u.searchParams;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  if (u.pathname === '/games/last-water-truck' || u.pathname.startsWith('/games/last-water-truck/')) {
    return serveWater(req, res, u);
  }
  if (u.pathname === '/games/new-year-cake-rush' || u.pathname.startsWith('/games/new-year-cake-rush/')) {
    return serveTruck(req, res, u);
  }
  if (u.pathname === '/games/skate-cake-rush' || u.pathname.startsWith('/games/skate-cake-rush/')) {
    return serveSkate(req, res, u);
  }
  if (u.pathname.startsWith('/spotlight-photo/')) {
    const key = leaders19()[0]?.portrait29;
    res.setHeader('Cache-Control', 'private, no-store');
    if (!key || req.method !== 'GET' || u.pathname !== '/spotlight-photo/' + key) {
      res.writeHead(404);
      return res.end();
    }
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    return fs
      .createReadStream(spotFile29(key))
      .on('error', () => res.destroy())
      .pipe(res);
  }
  if (u.pathname.startsWith('/portrait/')) {
    const o = activeWheel();
    if (req.method !== 'GET' || !o || u.pathname !== '/portrait/' + o.ref) {
      res.writeHead(404);
      return res.end();
    }
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    return fs
      .createReadStream(wheelPath(o.ref))
      .on('error', () => res.destroy())
      .pipe(res);
  }
  const back = (where = '/') => {
    res.writeHead(303, { Location: where });
    res.end();
  };
  const fail = () => {
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    res.end('Sign-in failed or expired. Return to the village to try again.');
  };
  if (u.pathname === '/players') {
    res.setHeader('Content-Type','application/json');
    return res.end(JSON.stringify({players:io.sockets.adapter.rooms.get('VILLAGE')?.size || 0}));
  }
  if (u.pathname === '/healthz')return res.end('ok');
  if (u.pathname === '/' || u.pathname === '/index.html') {
    res.setHeader('Content-Type','text/html; charset=utf-8');
    return res.end(home);
  }
  if (u.pathname === '/games/christmas-village' || u.pathname === '/games/christmas-village/') {
    const login = JSON.stringify(who(req)?.name || '').replace(/</g, '\\u003c');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.end(
      raw.replace(
        "league:false, facebook:false, login:'', socketURL: ''",
        () => `league:true, facebook:${useFB}, login:${login}, socketURL:location.origin`,
      ),
    );
  }
  if (useFB && u.pathname === '/auth/facebook') {
    const state = nonce(),
      room = q.get('room');
    pending.set(state, {
      room: /^[A-Z0-9]{4,16}$/.test(room) ? room : 'VILLAGE',
      until: Date.now() + 600000,
    });
    res.setHeader(
      'Set-Cookie',
      '__Host-state=' + state + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=600',
    );
    return back(
      'https://www.facebook.com/' +
        version +
        '/dialog/oauth?' +
        new URLSearchParams({
          client_id: env.FB_APP_ID,
          redirect_uri: redirect,
          response_type: 'code',
          scope: 'public_profile',
          state,
        }),
    );
  }
  if (useFB && u.pathname === '/auth/callback') {
    const state = q.get('state'),
      intent = pending.get(state);
    if (!intent || intent.until < Date.now() || cookie(req, '__Host-state') !== state || !q.get('code'))
      return fail();
    pending.delete(state);
    try {
      const api = 'https://graph.facebook.com/' + version;
      const token = await fetch(api + '/oauth/access_token', {
        method: 'POST',
        body: new URLSearchParams({
          client_id: env.FB_APP_ID,
          client_secret: env.FB_APP_SECRET,
          code: q.get('code'),
          redirect_uri: redirect,
        }),
        signal: AbortSignal.timeout(10000),
      }).then((r) => r.json());
      if (!token.access_token) return fail();
      const profile = await fetch(api + '/me?fields=id,name', {
        headers: { Authorization: 'Bearer ' + token.access_token },
        signal: AbortSignal.timeout(10000),
      }).then((r) => r.json());
      if (!/^\d+$/.test(profile.id) || !profile.name) return fail();
      const session = nonce();
      sessions.set(session, {
        id: 'facebook-' + profile.id,
        name: String(profile.name).slice(0, 18),
        until: Date.now() + 86400000,
      });
      res.setHeader(
        'Set-Cookie',
        '__Host-village=' + session + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=86400',
      );
      return back('/games/christmas-village/#room=' + intent.room);
    } catch {
      return fail();
    }
  }
  if (req.method === 'POST' && req.url === '/logout' && req.headers.origin === origin) {
    const key = cookie(req, '__Host-village');
    sessions.delete(key);
    res.setHeader('Set-Cookie', '__Host-village=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0');
    for (const s of io.sockets.sockets.values())
      if (key && cookie(s.request, '__Host-village') === key) s.disconnect(true);
    return res.end('ok');
  }
  res.writeHead(404);
  res.end();
});
const io = new Server(server, {
  maxHttpBufferSize: 48000,
  allowRequest: (req, done) => done(null, !req.headers.origin || webOrigins.has(req.headers.origin)),
});
const clients = new Map();
function push(s) {
  s.emit('league:table', attachSpotlight(s, league.view(db, s.data.person)));
}
// V29. Room progress is independent of skiing. Keep the most recent suggestions on disk.
const calendar28 = new Map(),
  ideaFile28 = path.join(dataRoot, 'suggestions28.json');
let suggestions28 = new Map();
try {
  suggestions28 = new Map(JSON.parse(fs.readFileSync(ideaFile28, 'utf8')));
} catch (e) {
  if (e.code !== 'ENOENT') throw e;
}
function joinCalendar28(s, room, name) {
  if (!calendar28.has(room)) calendar28.set(room, Date.now());
  s.emit('calendar28', { start: calendar28.get(room), now: Date.now(), list: suggestions28.get(room) || [] });
  let submitted = 0;
  s.on('idea28', (text, ack) => {
    if (typeof ack !== 'function') return;
    const now = Date.now();
    if (now - submitted < 3500) return ack('Please wait a few seconds.');
    if (typeof text !== 'string' || !text.trim() || text.length > 180) return ack('Use 1 to 180 characters.');
    submitted = now;
    const idea = { key: s.id + '-' + now, name, text: text.trim(), at: now };
    const copy = new Map(suggestions28);
    copy.delete(room);
    copy.set(room, [...(suggestions28.get(room) || []), idea].slice(-60));
    if (copy.size > 500) copy.delete(copy.keys().next().value);
    try {
      fs.writeFileSync(ideaFile28 + '.new', JSON.stringify([...copy]));
      fs.renameSync(ideaFile28 + '.new', ideaFile28);
    } catch {
      return ack('Could not save your idea. Please try again.');
    }
    suggestions28 = copy;
    io.to(room).emit('idea28', idea);
    ack('');
  });
  s.on('disconnect', () => {
    if (!io.sockets.adapter.rooms.has(room)) calendar28.delete(room);
  });
}

io.on('connection', (s) => {
  let key,
    room,
    id,
    name,
    rate = 0,
    epoch = 0,
    lastEdit = 0;
  const started = {};
  s.on('join', (m) => {
    if (
      key ||
      !m ||
      !/^\w{4,16}$/.test(m.room) ||
      !/^[A-F0-9]{10}$/.test(m.id) ||
      !/^[A-F0-9]{40}$/.test(m.secret)
    )
      return;
    const guest = 'guest-' + createHash('sha256').update(m.secret).digest('hex');
    s.data.person = who(s.request)?.id || guest;
    room = m.room;
    id = m.id;
    name = String(m.name || 'Guest').slice(0, 18);
    key = room + ':' + id;
    if (clients.has(key)) {key = null;return s.disconnect(true);}
    clients.set(key, s);
    s.join(room);
    s.emit('voice:ready');
    joinCalendar28(s, room, name);
    push(s);
  });
  // Voice backup for networks that block direct WebRTC. Never store or log
  // audio. Use room-scoped targets, bounded rates and drop late packets.
  let micSession='', frameTokens=10, lastFrame=Date.now();
  s.on('voice:frame', (targets, session, frame) => {
    if (!key || !micSession || session!==micSession || !Array.isArray(targets) ||
        !targets.length || targets.length>128 || typeof frame!=='string' ||
        frame.length!==856 || !/^[A-Za-z0-9+/]{854}==$/.test(frame)) return;
    const now=Date.now();
    frameTokens=Math.min(10,frameTokens+Math.max(0,now-lastFrame)*.03);
    lastFrame=now;
    if (frameTokens<1) return;
    frameTokens--;
    for (const target of new Set(targets)) {
      if (typeof target!=='string' || target===id || !/^[A-F0-9]{10}$/.test(target)) continue;
      const receiver=clients.get(room+':'+target);
      if (receiver && receiver.conn.writeBuffer.length < 12) receiver.emit('voice:frame',id,session,frame);
    }
  });
  s.on('village', (m) => {
    if (m?.to != null && (typeof m.to !== 'string' || !/^[A-F0-9]{10}$/.test(m.to))) return;
    if (m?.kind === 'card28') return; // V28 greetings are read-only in this release.
    if (!key || !m || typeof m.kind !== 'string' || m.room !== room || m.from !== id) return;
    if (Date.now() - epoch > 1000) {
      rate = 0;
      epoch = Date.now();
    }
    if (++rate > 75) return;
    if (m.kind==='voice' && !m.to) return;
    if (m.kind==='state' || m.kind==='hello') {
      const token=m.payload?.voiceSession;
      micSession=m.payload?.mic===true && typeof token==='string' &&
        /^[A-F0-9]{10}$/.test(token) ? token : '';
    } else if (m.kind==='leave') micSession='';
    const dst = m.to ? clients.get(room + ':' + m.to) : s.to(room);
    dst?.emit('village', { room, from: id, to: m.to, kind: m.kind, payload: m.payload });
  });
  receivePhoto(s);
  receiveSpot29(s);
  s.on('spotlight:checkout', (m, ack) => createSpot(s, name, m, ack));
  s.on('league:start', (k) => {
    if (key && (k === 'ski' || k === 'blast')) started[k] = Date.now();
  });
  s.on('league:edit', (m, ack) => {
    if (!key || typeof ack !== 'function' || !m) return;
    if (!['ski', 'blast', 'links', 'country'].includes(m.kind))
      return ack('Use verified checkout for Spotlight');
    const { kind, value } = m,
      now = Date.now();
    if (now - lastEdit < 90) return ack('Wait a moment');
    lastEdit = now;
    if (kind === 'blast' || kind === 'ski') {
      const elapsed = now - started[kind];
      delete started[kind];
      if (
        !(elapsed >= (kind === 'blast' ? 28500 : 40500)) ||
        (kind === 'ski' && Math.abs(elapsed - value) > 5000)
      )
        return ack('Please replay from the start');
    }
    const copy = { ...db };
    if (db[s.data.person]) copy[s.data.person] = structuredClone(db[s.data.person]);
    const err = league.edit(copy, s.data.person, name, kind, value);
    if (err) return ack(err);
    try {
      fs.writeFileSync(file + '.new', JSON.stringify(copy), { mode: 0o600 });
      fs.renameSync(file + '.new', file);
    } catch {
      return ack('Could not save result');
    }
    db = copy;
    for (const client of clients.values()) push(client);
    ack('');
  });
  s.on('disconnect', () => {
    if (key && clients.get(key) === s) {
      clients.delete(key);
      s.to(room).emit('village', { room, from: id, kind: 'leave' });
    }
  });
});
server.listen(port, "0.0.0.0", () => console.log('Village ready at ' + origin));
// Score submissions can never change the paid leaderboard.
function villageLeague() {
  const validCountries = new Set([
    'AF',
    'AX',
    'AL',
    'DZ',
    'AS',
    'AD',
    'AO',
    'AI',
    'AQ',
    'AG',
    'AR',
    'AM',
    'AW',
    'AU',
    'AT',
    'AZ',
    'BS',
    'BH',
    'BD',
    'BB',
    'BY',
    'BE',
    'BZ',
    'BJ',
    'BM',
    'BT',
    'BO',
    'BQ',
    'BA',
    'BW',
    'BV',
    'BR',
    'IO',
    'BN',
    'BG',
    'BF',
    'BI',
    'CV',
    'KH',
    'CM',
    'CA',
    'KY',
    'CF',
    'TD',
    'CL',
    'CN',
    'CX',
    'CC',
    'CO',
    'KM',
    'CK',
    'CR',
    'HR',
    'CU',
    'CW',
    'CY',
    'CZ',
    'CI',
    'CD',
    'DK',
    'DJ',
    'DM',
    'DO',
    'EC',
    'EG',
    'SV',
    'GQ',
    'ER',
    'EE',
    'SZ',
    'ET',
    'FK',
    'FO',
    'FM',
    'FJ',
    'FI',
    'FR',
    'GF',
    'PF',
    'TF',
    'GA',
    'GM',
    'GE',
    'DE',
    'GH',
    'GI',
    'GR',
    'GL',
    'GD',
    'GP',
    'GU',
    'GT',
    'GG',
    'GN',
    'GW',
    'GY',
    'HT',
    'HM',
    'VA',
    'HN',
    'HK',
    'HU',
    'IS',
    'IN',
    'ID',
    'IR',
    'IQ',
    'IE',
    'IM',
    'IL',
    'IT',
    'JM',
    'JP',
    'JE',
    'JO',
    'KZ',
    'KE',
    'KI',
    'XK',
    'KW',
    'KG',
    'LA',
    'LV',
    'LB',
    'LS',
    'LR',
    'LY',
    'LI',
    'LT',
    'LU',
    'MO',
    'MG',
    'MW',
    'MY',
    'MV',
    'ML',
    'MT',
    'MH',
    'MQ',
    'MR',
    'MU',
    'YT',
    'MX',
    'MD',
    'MC',
    'MN',
    'ME',
    'MS',
    'MA',
    'MZ',
    'MM',
    'NA',
    'NR',
    'NP',
    'NL',
    'NC',
    'NZ',
    'NI',
    'NE',
    'NG',
    'NU',
    'NF',
    'KP',
    'MK',
    'MP',
    'NO',
    'OM',
    'PK',
    'PW',
    'PA',
    'PG',
    'PY',
    'PE',
    'PH',
    'PN',
    'PL',
    'PT',
    'PR',
    'QA',
    'CG',
    'RO',
    'RU',
    'RW',
    'RE',
    'BL',
    'SH',
    'KN',
    'LC',
    'MF',
    'PM',
    'VC',
    'WS',
    'SM',
    'ST',
    'SA',
    'SN',
    'RS',
    'SC',
    'SL',
    'SG',
    'SX',
    'SK',
    'SI',
    'SB',
    'SO',
    'ZA',
    'GS',
    'KR',
    'SS',
    'ES',
    'LK',
    'PS',
    'SD',
    'SR',
    'SJ',
    'SE',
    'CH',
    'SY',
    'TW',
    'TJ',
    'TZ',
    'TH',
    'TL',
    'TG',
    'TK',
    'TO',
    'TT',
    'TN',
    'TM',
    'TC',
    'TV',
    'TR',
    'UG',
    'UA',
    'AE',
    'GB',
    'UM',
    'US',
    'UY',
    'UZ',
    'VU',
    'VE',
    'VN',
    'VG',
    'VI',
    'WF',
    'EH',
    'YE',
    'ZM',
    'ZW',
  ]);
  const blank = () => ({ name: 'Guest', links: {}, ski: 0, blast: 0 });
  function url(value, kind) {
    let v = String(value || '').trim();
    if (!v || v.length > 240 || /[\s\\<>"]/.test(v)) return '';
    const host = { ig: 'instagram.com', fb: 'facebook.com' }[kind];
    if (host && /^@?[\w.-]+$/.test(v) && !v.endsWith(host)) v = host + '/' + v.replace(/^@/, '');
    try {
      const u = new URL(/^https:\/\//i.test(v) ? v : 'https://' + v);
      if (
        u.protocol !== 'https:' ||
        u.username ||
        u.password ||
        u.port ||
        !/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(u.hostname)
      )
        return '';
      if (host) {
        if (u.hostname.replace(/^(www|m)\./, '') !== host) return '';
        if (kind === 'fb' && u.pathname === '/profile.php' && /^\d+$/.test(u.searchParams.get('id')))
          return 'https://www.facebook.com/profile.php?id=' + u.searchParams.get('id');
        if (!/^\/[\w.-]{1,80}\/?$/.test(u.pathname)) return '';
        return 'https://www.' + host + u.pathname;
      }
      return u.href.slice(0, 300);
    } catch {
      return '';
    }
  }
  function top(db, k) {
    return Object.entries(db)
      .filter(([id, p]) => p[k] > 0)
      .sort((a, b) => (a[1][k] - b[1][k]) * (k === 'ski' ? 1 : -1));
  }
  function edit(db, id, name, kind, v) {
    const p = db[id] || blank();
    if (kind === 'country') {
      if (!validCountries.has(v)) return 'Choose a valid country.';
      p.country = v;
    } else if (kind === 'links') {
      const clean = {};
      for (const k of ['ig', 'fb', 'web']) {
        const val = String(v?.[k] || '').trim();
        if (val && !url(val, k))
          return 'Check your ' + { ig: 'Instagram', fb: 'Facebook', web: 'website' }[k] + ' link';
        if (val) clean[k] = url(val, k);
      }
      p.links = clean;
    } else if (kind === 'ski') {
      if (!Number.isSafeInteger(v) || v < 42000 || v > 3600000) return 'Invalid run time';
      p.ski = p.ski ? Math.min(p.ski, v) : v;
    } else if (kind === 'blast') {
      if (!Number.isSafeInteger(v) || v < 1 || v > 100) return 'Invalid round';
      p.blast = Math.max(p.blast, v);
    } else return 'Unknown action';
    p.name =
      String(name)
        .replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '')
        .trim()
        .slice(0, 18) || 'Guest';
    db[id] = p;
    return '';
  }
  function view(db, id) {
    const r = { mine: db[id] || blank(), bid: [], cash: 'off' };
    r.flags = {};
    for (const { country } of Object.values(db))
      if (validCountries.has(country)) r.flags[country] = (r.flags[country] || 0) + 1;
    for (const k of ['ski', 'blast'])
      r[k] = top(db, k)
        .slice(0, 10)
        .map(([key, p]) => ({ name: p.name, value: p[k], self: key === id, links: p.links }));
    return r;
  }
  return { edit, view, url };
}
