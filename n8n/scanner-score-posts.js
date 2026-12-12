// n8n Code node: "Score Posts Per Hacker"
// Workflow: Schedule (every 10 min) -> HTTP GET X recent search -> Data table "get all rows" (executeOnce)
//           -> this Code node -> Data table upsert matched on `handle`.
//
// HTTP node (X API v2 recent search), Bearer auth credential:
//   GET https://api.x.com/2/tweets/search/recent
//   query        = @ACCOUNT_A @ACCOUNT_B -is:retweet -is:reply -from:ACCOUNT_A -from:ACCOUNT_B -from:SPONSOR
//   max_results  = 100
//   tweet.fields = created_at,author_id,attachments
//   expansions   = attachments.media_keys,author_id
//   media.fields = type
//   user.fields  = username,name
//   Pagination: next_token = {{ $response.body.meta.next_token }}, stop when it is empty, max 10 pages.
//
// The HTTP node must be named "Search X Posts" (or change the name below).
// Staff columns used: follows_zcash, follows_webzero (rename for your accounts), rejected_links.

// ===== EDIT SCORING HERE =====
const PTS = { follow: 1, text: 2, photo: 3, video: 5 };
const CAP = { text: 3, photo: 3, video: 3 };
const EVENT_START = null; // e.g. '2026-11-05T09:00:00+05:30' to ignore posts before the event. Set it!
// =============================
// Staff can reject a low-effort post by pasting its link into the row's rejected_links column.
// Rejected posts are removed from the score on the next run and never re-added.

const pages = $('Search X Posts').all().map(i => i.json);
const tweets = [], media = {}, users = {};
for (const p of pages) {
  for (const t of (p.data || [])) tweets.push(t);
  for (const m of ((p.includes || {}).media || [])) media[m.media_key] = m.type;
  for (const u of ((p.includes || {}).users || [])) users[u.id] = u;
}

const startMs = EVENT_START ? new Date(EVENT_START).getTime() : 0;
const tsFromId = (id) => Number((BigInt(id) >> 22n) + 1288834974657n);
const idsFrom = (text) => { const s = new Set(); const re = /status\/(\d+)/g; let m; while ((m = re.exec(String(text || ''))) !== null) s.add(m[1]); return s; };

const existing = {};
for (const r of $input.all().map(i => i.json)) if (r && r.handle) existing[r.handle] = r;

const found = {};
for (const t of tweets) {
  const u = users[t.author_id];
  if (!u) continue;
  if (startMs && tsFromId(t.id) < startMs) continue;
  const types = ((t.attachments || {}).media_keys || []).map(k => media[k]);
  const kind = types.some(x => x === 'video') ? 'video' : (types.some(x => x === 'photo' || x === 'animated_gif') ? 'photo' : 'text');
  const h = u.username.toLowerCase();
  found[h] = found[h] || { name: u.name, text: new Set(), photo: new Set(), video: new Set() };
  found[h][kind].add(t.id);
}

const handles = new Set(Object.keys(found));
for (const [h, r] of Object.entries(existing)) if (r.rejected_links) handles.add(h);

const byTime = (a, b) => (BigInt(a) < BigInt(b) ? -1 : 1);
const out = [];
for (const h of handles) {
  const f = found[h] || { name: '', text: new Set(), photo: new Set(), video: new Set() };
  const ex = existing[h] || {};
  const rejected = idsFrom(ex.rejected_links);
  const video = new Set([...idsFrom(ex.video_links), ...f.video]);
  const photo = new Set([...idsFrom(ex.photo_links), ...f.photo]);
  const text = new Set([...idsFrom(ex.text_links), ...f.text]);
  for (const id of video) { photo.delete(id); text.delete(id); }
  for (const id of photo) text.delete(id);
  for (const id of rejected) { video.delete(id); photo.delete(id); text.delete(id); }
  const vids = [...video].sort(byTime), pics = [...photo].sort(byTime), txts = [...text].sort(byTime);
  const countedV = vids.slice(0, CAP.video), countedP = pics.slice(0, CAP.photo), countedT = txts.slice(0, CAP.text);
  const counted = [...countedV, ...countedP, ...countedT];
  const lastMs = counted.length ? Math.max(...counted.map(tsFromId)) : Date.now();
  const points = (ex.follows_zcash ? PTS.follow : 0) + (ex.follows_webzero ? PTS.follow : 0) + countedT.length * PTS.text + countedP.length * PTS.photo + countedV.length * PTS.video;
  const link = id => 'https://x.com/' + h + '/status/' + id;
  const photoLinks = pics.map(link).join('\n'), videoLinks = vids.map(link).join('\n'), textLinks = txts.map(link).join('\n');
  if (ex.handle && ex.photo_links === photoLinks && ex.video_links === videoLinks && (ex.text_links || '') === textLinks && ex.points === points) continue;
  out.push({ json: {
    handle: h,
    name: f.name || ex.name || '',
    photo_links: photoLinks,
    video_links: videoLinks,
    text_links: textLinks,
    photo_count: countedP.length,
    video_count: countedV.length,
    text_count: countedT.length,
    points,
    last_submitted: new Date(lastMs).toISOString()
  } });
}
return out;
