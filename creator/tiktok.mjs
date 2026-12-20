import { get } from 'node:https';
import { lookup } from 'node:dns';
import { BlockList } from 'node:net';

const blocked = new BlockList();
for (const prefix of [
  '0.0.0.0/8',
  '10.0.0.0/8',
  '100.64.0.0/10',
  '127.0.0.0/8',
  '169.254.0.0/16',
  '172.16.0.0/12',
  '192.0.0.0/24',
  '192.0.2.0/24',
  '192.88.99.0/24',
  '192.168.0.0/16',
  '198.18.0.0/15',
  '198.51.100.0/24',
  '203.0.113.0/24',
  '224.0.0.0/3',
]) {
  const [ip, bits] = prefix.split('/');
  blocked.addSubnet(ip, +bits);
}
export const publicIPv4 = (ip) => !blocked.check(ip);
const hosts = new Set(['www.tiktok.com', 'tiktok.com', 'm.tiktok.com', 'vm.tiktok.com', 'vt.tiktok.com']);
export function tiktok(raw) {
  if (!raw || raw.length > 2048 || /[\s\\|]/u.test(raw)) return;
  const u = URL.canParse(raw) && new URL(raw);
  if (!u || u.protocol !== 'https:' || !hosts.has(u.hostname) || u.port || u.username || u.password) return;
  const short = ['vm.tiktok.com', 'vt.tiktok.com'].includes(u.hostname);
  const path = u.pathname.replace(/\/$/, '');
  const video = !short && path.match(/^\/@[\w.-]{1,60}\/video\/(\d{1,32})$/);
  if (video) return { identity: 'v/' + video[1], url: 'https://www.tiktok.com' + path };
  if (!(short ? /^\/[\w-]{1,120}$/ : /^\/t\/[\w-]{1,120}$/).test(path)) return;
  const url = 'https://' + (short ? u.hostname : 'www.tiktok.com') + path + '/';
  return { identity: url, url };
}

export function firstTikTok(text) {
  for (const [part] of text.matchAll(/https:\/\/[^\s<>"|]+/gi)) {
    const original = part.replace(/[.,!;:…)\]]+$/, '');
    const link = tiktok(original);
    if (link) return { ...link, original };
  }
}

// Resolve in the socket lookup, with no second DNS lookup or automatic redirects.
function read(url, signal) {
  return new Promise((resolve, reject) => {
    const req = get(
      url,
      {
        signal,
        family: 4,
        agent: false,
        lookup(host, _, done) {
          lookup(host, { family: 4 }, (err, ip) => {
            if (err || !publicIPv4(ip)) return done(err || Error('Adresse refusée'));
            done(null, ip, 4);
          });
        },
      },
      (res) => {
        const status = res.statusCode,
          location = res.headers.location;
        if (status !== 200 || !url.includes('/oembed?')) {
          res.destroy();
          return resolve({ status, location });
        }
        const chunks = [];
        let size = 0;
        res.on('error', reject);
        res.on('data', (chunk) => {
          if ((size += chunk.length) > 100000) res.destroy(Error('Aperçu trop grand'));
          else chunks.push(chunk);
        });
        res.on('end', () => resolve({ status, body: Buffer.concat(chunks).toString('utf8') }));
      },
    );
    req.on('error', reject);
  });
}
function thumbnail(value) {
  if (typeof value !== 'string' || value.length > 1500 || !URL.canParse(value)) return '';
  const u = new URL(value);
  return u.protocol === 'https:' &&
    !u.port &&
    !u.username &&
    !u.password &&
    /\.(tiktokcdn(?:-us|-eu)?\.com|tiktok\.com|tiktokcdn-us\.com|tiktokv\.com)$/.test(u.hostname)
    ? u.href
    : '';
}
export async function inspectTikTok(raw, request = read) {
  const signal = AbortSignal.timeout(7000);
  let link = tiktok(raw);
  if (!link) throw Error('Lien TikTok invalide');
  try {
    for (let i = 0; !link.identity.startsWith('v/'); i++) {
      if (i >= 4) throw Error();
      const { status, location } = await request(link.url, signal);
      if (status === 404 || status === 410) return { ...link, state: 'unavailable' };
      if (status === 200) return { ...link, state: 'missing' };
      if (![301, 302, 303, 307, 308].includes(status) || !location) throw Error();
      const target = tiktok(new URL(location, link.url).href);
      if (!target) throw Error();
      link = target;
    }
    const meta = await request('https://www.tiktok.com/oembed?url=' + encodeURIComponent(link.url), signal);
    if ([403, 404, 410].includes(meta.status)) return { ...link, state: 'unavailable' };
    if (meta.status !== 200) throw Error();
    const data = JSON.parse(meta.body);
    const clean = (s, n) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, n) : '');
    const title = clean(data.title, 160),
      author = clean(data.author_name, 80),
      image = thumbnail(data.thumbnail_url);
    return { ...link, title, author, image, state: title || author || image ? 'ready' : 'missing' };
  } catch {
    return { ...link, state: 'error' };
  }
}
