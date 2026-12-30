// Checks the PHP side against a TEST database (it adds people and posts, so never run it on the real one).
//   node tests/api.mjs http://localhost/umurage-test/ path/to/php-error.log
// The error log is where a test computer (APP_ENV=local, no email set up) writes password reset codes.
import { readFileSync } from 'node:fs';
const base = process.argv[2], logFile = process.argv[3];
if (!base) { console.error('Usage: node tests/api.mjs <site address> [error log]'); process.exit(2); }
let ok = 0, bad = 0;
const is = (name, cond, extra) => { cond ? ok++ : (bad++, console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra).slice(0, 400))); };
const call = async (path, body, token, method) => {
  const r = await fetch(new URL('api/' + path, base), { method: method || (body === undefined ? 'GET' : 'POST'), headers: { ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(body instanceof FormData ? {} : { 'Content-Type': 'application/json' }) }, body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body) });
  const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch { is('JSON from ' + path, false, t); }
  return { s: r.status, ...(j || {}) };
};
const sel = async (table, x = {}, token) => { const r = await call('data.php', { queries: [{ table, ...x }] }, token); return r.results?.[0] || r; };
const op = (o, table, values, filters, token) => call('data.php', { op: o, table, values, filters }, token);
const n = Date.now().toString(36);
const join = async (u, extra = {}) => { const r = await call('auth/register.php', { email: `${u}${n}@example.com`, username: `${u}${n}`, full_name: `Test ${u}`, password: 'green hills 77', ...extra }); is('register ' + u, r.s === 201 && r.token, r); return { t: r.token, ...r.user }; };

// ── Accounts
const phone = '0788' + String(Math.floor(Math.random() * 1e6)).padStart(6, '0');
const a = await join('ana', { phone_number: phone }), b = await join('ben'), c = await join('cia');
is('no password in the answer', !JSON.stringify(a).includes('hash'));
is('weak password refused', (await call('auth/register.php', { email: `w${n}@example.com`, username: `w${n}`, full_name: 'W', password: 'password' })).code === 'password');
is('same username refused', (await call('auth/register.php', { email: `x${n}@example.com`, username: a.username, full_name: 'X', password: 'green hills 77' })).s === 409);
is('can\'t register as admin', (await join('adm', { is_admin: true, role: 'admin', verified: true })).is_admin === false);
for (const who of [a.email, a.username, a.username.toUpperCase(), phone, '+25' + phone]) is('sign in with ' + who, (await call('auth/login.php', { identifier: who, password: 'green hills 77' })).token);
is('wrong password', (await call('auth/login.php', { identifier: a.email, password: 'nope nope' })).s === 401);
is('me', (await call('auth/me.php', undefined, a.t)).user?.id === a.id);
is('no token, no user', (await call('auth/me.php')).user === null);

// ── Private data
is('profiles: only your own', (await sel('profiles', {}, b.t)).data?.length === 1);
is('profiles: nothing when signed out', (await sel('profiles')).data?.length === 0);
is('public profile hides email', (await sel('public_profiles', { select: 'email' }, b.t)).error);
is('public profile has no phone', !('phone_number' in ((await sel('public_profiles', { filters: [['id', 'eq', a.id]] })).data?.[0] || { phone_number: 1 })));
for (const t of ['users', 'sessions', 'password_resets', 'auth_throttle', 'marketplace_orders', 'conversations', 'x; DROP TABLE posts']) is('closed table ' + t, (await sel(t, {}, a.t)).error);
is('bad column', (await sel('posts', { select: 'id, (SELECT 1)' }, a.t)).error);
is('bad order', (await sel('posts', { order: [['id; DROP TABLE posts', true]] }, a.t)).error);
is('injection in a value is only text', (await sel('posts', { filters: [['title', 'eq', "' OR 1=1 -- "]] }, a.t)).data?.length === 0);
await op('update', 'profiles', { is_admin: true, verified: true, followers_count: 9999, bio: 'Hello' }, [['id', 'eq', a.id]], a.t);
let me = (await call('auth/me.php', undefined, a.t)).user;
is('can\'t promote yourself', me.bio === 'Hello' && !me.is_admin && !me.verified && me.followers_count === 0, me);
is('can\'t edit someone else', (await op('update', 'profiles', { bio: 'x' }, [['id', 'eq', a.id]], b.t)).data?.length === 0);
is('update needs a filter', (await op('update', 'profiles', { bio: 'x' }, [], b.t)).s === 400);

// ── Posts, likes, comments, counters, notifications
const post = (await op('insert', 'posts', { type: 'article', title: 'Imigongo', description: 'How it is made', tags: ['art'], likes_count: 500, user_id: b.id }, null, a.t)).data?.[0];
is('post belongs to its writer', post?.user_id === a.id && post.likes_count === 0 && Array.isArray(post.tags), post);
const draft = (await op('insert', 'posts', { type: 'article', title: 'Draft', published: false }, null, a.t)).data?.[0];
is('draft hidden from others', (await sel('posts', { filters: [['id', 'eq', draft.id]] }, b.t)).data?.length === 0);
is('draft visible to me', (await sel('posts', { filters: [['id', 'eq', draft.id]] }, a.t)).data?.length === 1);
is('can\'t like a hidden draft', (await op('insert', 'likes', { post_id: draft.id }, null, b.t)).s === 404);
is('javascript link refused', (await op('insert', 'posts', { type: 'image', title: 'x', media_url: 'javascript:alert(1)' }, null, a.t)).s === 400);
is('signed out can\'t post', (await op('insert', 'posts', { type: 'article', title: 'x' }, null)).s === 401);
await op('insert', 'likes', { post_id: post.id }, null, b.t); await op('insert', 'likes', { post_id: post.id }, null, b.t);
await op('insert', 'comments', { post_id: post.id, content: 'Beautiful' }, null, b.t);
let p2 = (await sel('posts', { filters: [['id', 'eq', post.id]] })).data[0];
is('counters', p2.likes_count === 1 && p2.comments_count === 1, p2);
let no = (await sel('notifications', { order: [['created_at', false]] }, a.t)).data;
is('one like and one comment notice', no.length === 2 && no.every(x => x.actor_id === b.id), no);
is('notifications are private', (await sel('notifications', { filters: [['user_id', 'eq', a.id]] }, b.t)).data.length === 0);
is('can\'t fake a notification', (await op('insert', 'notifications', { user_id: a.id, type: 'x', message: 'x' }, null, b.t)).s === 403);
await op('delete', 'likes', null, [['post_id', 'eq', post.id], ['user_id', 'eq', b.id]], b.t);
is('unlike', (await sel('posts', { filters: [['id', 'eq', post.id]] })).data[0].likes_count === 0);
is('can\'t delete someone\'s post', (await op('delete', 'posts', null, [['id', 'eq', post.id]], b.t)).data.length === 0);
await op('insert', 'follows', { following_id: a.id }, null, b.t);
is('follow counters', (await sel('public_profiles', { filters: [['id', 'eq', a.id]] })).data[0].followers_count === 1);
is('feed', (await call('feed.php?tab=following', undefined, b.t)).posts?.some(x => x.id === post.id && x.author.username === a.username && x.author.followed_by_me));
is('feed hides drafts', !(await call('feed.php?tab=recent', undefined, b.t)).posts?.some(x => x.id === draft.id));
is('feed search', (await call('feed.php?q=imigo', undefined, b.t)).posts?.length > 0);
for (let i = 0; i < 7; i++) await op('insert', 'posts', { type: 'article', title: 'P' + i }, null, c.t);
for (const tab of ['recent', 'popular', 'foryou']) {
  const seen = []; let cur = '';
  do { const f = await call(`feed.php?tab=${tab}&user=${c.id}&limit=3&cursor=${encodeURIComponent(cur || '')}`, undefined, b.t); seen.push(...f.posts.map(x => x.id)); cur = f.next; } while (cur && seen.length < 30);
  is('paging ' + tab, seen.length === 7 && new Set(seen).size === 7, seen.length);
}
await call('view.php', { type: 'post', id: post.id }, b.t); await call('view.php', { type: 'post', id: post.id }, b.t); await call('view.php', { type: 'post', id: post.id }, a.t);
is('one view per person, not the writer', (await sel('posts', { filters: [['id', 'eq', post.id]] })).data[0].views_count === 1);

// ── Messages
const chat = (await call('messages.php', { start: b.id }, a.t)).id;
is('same chat from both sides', chat && (await call('messages.php', { start: a.id }, b.t)).id === chat);
await call('messages.php', { chat, content: 'Muraho' }, a.t);
is('third person can\'t read', (await call('messages.php?chat=' + chat, undefined, c.t)).s === 403);
is('third person can\'t write', (await call('messages.php', { chat, content: 'x' }, c.t)).s === 403);
is('third person sees none in data', (await sel('messages', {}, c.t)).data.length === 0);
is('can\'t join a chat', (await op('insert', 'conversation_members', { conversation_id: chat, user_id: c.id }, null, c.t)).s === 404);
is('unread', (await call('live.php', undefined, b.t)).messages === 1);
let cv = (await call('messages.php', undefined, b.t)).conversations;
is('chat list', cv.length === 1 && cv[0].unread_count === 1 && cv[0].other_user.id === a.id && cv[0].last_message.content === 'Muraho', cv);
const first = (await call('messages.php?chat=' + chat, undefined, b.t)).messages;
await call('messages.php', { chat, read: true }, b.t);
is('read clears', (await call('live.php', undefined, b.t)).messages === 0);
is('nothing newer', (await call(`messages.php?chat=${chat}&after=${encodeURIComponent(first[0].created_at)}`, undefined, b.t)).messages.length === 0);
is('read receipt', (await call('messages.php?chat=' + chat, undefined, a.t)).read_to);
is('can\'t change their message', (await op('update', 'messages', { content: 'x' }, [['id', 'eq', first[0].id]], b.t)).data.length === 0);

// ── Discussions
const topic = (await op('insert', 'discussion_topics', { title: 'Kwita Izina', body: 'What do you remember?', category: 'Traditions', pinned: true, votes: 99 }, null, a.t)).data[0];
is('topic can\'t pin or vote itself', !topic.pinned && topic.votes === 0);
const v = async (vote, t) => (await call('discussions.php', { do: 'vote', topic_id: topic.id, vote }, t));
is('vote', (await v('up', b.t)).votes === 1 && (await v('up', b.t)).votes === 0 && (await v('down', b.t)).votes === -1 && (await v('up', b.t)).votes === 1 && (await v('up', c.t)).votes === 2);
await op('insert', 'discussion_replies', { topic_id: topic.id, content: 'Yes' }, null, b.t);
is('reply count', (await sel('discussion_topics', { filters: [['id', 'eq', topic.id]] })).data[0].replies_count === 1);
is('invite', (await call('discussions.php', { do: 'invite', topic_id: topic.id, people: [c.id] }, a.t)).invited === 1 && (await sel('notifications', {}, c.t)).data.some(x => x.type === 'invite' && x.topic_id === topic.id));

// ── Events
const ev = (await op('insert', 'cultural_events', { title: 'Umuganura', start_date: '2027-08-06T10:00:00+02:00', location: 'Nyanza', event_type: 'Festival' }, null, a.t)).data?.[0];
is('event time kept', ev?.start_date.startsWith('2027-08-06T10:00:00') && ev.event_date === '2027-08-06', ev);
await op('upsert', 'event_registrations', { event_id: ev.id, status: 'attending' }, null, b.t); await op('upsert', 'event_registrations', { event_id: ev.id, status: 'interested' }, null, b.t);
is('one registration each', (r => r.rsvp_count === 1 && r.attendees_count === 0)((await sel('cultural_events', { filters: [['id', 'eq', ev.id]] })).data[0]));

// ── Marketplace
is('needs approval to sell', (await op('insert', 'marketplace_products', { title: 'Agaseke', price: 5000 }, null, a.t)).s === 403);
const seller = (await op('insert', 'sellers', { business_name: 'Ana Crafts', phone, status: 'approved' }, null, a.t)).data?.[0];
is('seller waits for approval', seller?.status === 'pending');
is('review is for admins', (await call('review.php', undefined, a.t)).s === 403 && (await call('review.php', { kind: 'seller', id: seller.id, approve: true }, a.t)).s === 403);

// ── Map
is('place outside Rwanda refused', (await call('places.php', { name: 'X', latitude: 10, longitude: 30, source_title: 'x' }, a.t)).s === 400);
const place = (await call('places.php', { name: 'Test place', latitude: -2.35, longitude: 29.75, source_title: 'Test source', category: 'museum' }, a.t)).id;
is('place waits for review', place && !(await sel('public_cultural_places')).data.some(x => x.id === place));

// ── Files
const up = async (name, bytes, type, t) => { const f = new FormData(); f.append('file', new Blob([bytes], { type }), name); return call('upload.php', f, t); };
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const good = await up('me.png', png, 'image/png', a.t);
is('picture upload', good.s === 201 && /^uploads\/image\/\d{4}-\d\d\/[0-9a-f]{24}\.png$/.test(good.path || ''), good);
is('picture opens', (await fetch(new URL(good.path, base))).headers.get('content-type') === 'image/png');
is('php refused', (await up('x.php', '<?php echo 1;', 'image/png', a.t)).s === 415);
is('php dressed as a picture refused', (await up('x.png', '<?php echo 1;', 'image/png', a.t)).s === 415);
is('svg and html refused', (await up('x.svg', '<svg/>', 'image/svg+xml', a.t)).s === 415 && (await up('x.html', '<b>', 'text/html', a.t)).s === 415);
is('upload needs sign-in', (await up('me.png', png, 'image/png')).s === 401);
is('settings can\'t be opened', (await fetch(new URL('api/config/db.php', base))).status === 403 && (await fetch(new URL('.env', base))).status === 403);

// ── Search, AI off
is('search', (await call('search.php?q=imigo', undefined, a.t)).results.some(x => x.kind === 'post' && x.id === post.id));
const ai = await call('ai/guide.php', { messages: [{ role: 'user', content: 'Tell me about Imigongo' }] }, a.t);
is('the guide names a source only when it used one', ai.s === 200 && (ai.from === 'records' ? ai.sources.length > 0 : ai.sources.length === 0), ai);

// ── Changing and resetting the password
is('change needs the current one', (await call('auth/change-password.php', { current: 'wrong one', password: 'blue river 88' }, a.t)).s === 403);
const other = (await call('auth/login.php', { identifier: a.email, password: 'green hills 77' })).token;
is('change', (await call('auth/change-password.php', { current: 'green hills 77', password: 'blue river 88' }, a.t)).success);
is('other devices signed out, this one stays', (await call('auth/me.php', undefined, other)).user === null && (await call('auth/me.php', undefined, a.t)).user);
if (logFile) {
  const code = () => { const m = [...readFileSync(logFile, 'utf8').matchAll(new RegExp(`reset code for ${a.email}: (\\d{6})`, 'g'))]; return m.at(-1)?.[1]; };
  const f1 = await call('auth/forgot-password.php', { identifier: a.username }), f2 = await call('auth/forgot-password.php', { identifier: 'nobody' + n });
  is('same answer for a known and an unknown account', f1.s === f2.s && f1.message === f2.message, [f1, f2]);
  await new Promise(r => setTimeout(r, 400));
  const k = code(); is('code sent', !!k);
  is('no code in the answer', !JSON.stringify(f1).includes(k));
  is('code can\'t be used for someone else', (await call('auth/reset-password.php', { identifier: b.email, code: k, password: 'red mountain 99' })).s === 401);
  is('check a good code', (await call('auth/reset-password.php', { identifier: a.email, code: k, check: true })).success);
  is('weak new password keeps the code', (await call('auth/reset-password.php', { identifier: a.email, code: k, password: '12345678' })).code === 'password');
  is('reset', (await call('auth/reset-password.php', { identifier: a.email, code: k, password: 'red mountain 99' })).success);
  is('signed out everywhere', (await call('auth/me.php', undefined, a.t)).user === null);
  is('code works once', (await call('auth/reset-password.php', { identifier: a.email, code: k, password: 'red mountain 98' })).s === 401);
  is('new password works', (await call('auth/login.php', { identifier: a.email, password: 'red mountain 99' })).token);
  await call('auth/forgot-password.php', { identifier: a.email }); await new Promise(r => setTimeout(r, 400));
  const k2 = code(), wrong = k2 === '111111' ? '222222' : '111111';
  for (let i = 0; i < 5; i++) await call('auth/reset-password.php', { identifier: a.email, code: wrong, password: 'red mountain 98' });
  is('five wrong tries end the code', (await call('auth/reset-password.php', { identifier: a.email, code: k2, password: 'red mountain 98' })).s === 401);
}
console.log(`${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
