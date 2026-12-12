// n8n Code node: "Build Leaderboard HTML" (mode: run once for all items)
// Workflow: GET webhook -> Data table "get all rows" (alwaysOutputData) -> this node -> Respond to Webhook ({{ $json.html }}).
// Replace the event name, the two account handles and ASSET with your own. Assets used: border, ornament, wave,
// plus one image per tier (crocs, tee, passport, zec).

// ===== EDIT PRIZES + SCORING HERE =====
const TIERS = [
  { key: 'crocs', name: 'Crocs', pts: 10, qty: 45, img: 'crocs', eg: '1 video + 1 photo + 2 follows' },
  { key: 'tee', name: 'T-shirt', pts: 8, qty: 40, img: 'tee', eg: '1 video + 1 photo' },
  { key: 'passport', name: 'Passport', pts: 5, qty: 40, img: 'passport', eg: '1 video' },
  { key: 'zec', name: 'ZEC', pts: 3, qty: 25, img: 'zec', eg: '1 photo' }
];
const PTS = { follow: 1, text: 2, photo: 3, video: 5 };
const ASSET = 'https://YOUR-N8N-HOST/webhook/asset?n='; // your asset server or CDN base URL
// ======================================

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const all = $input.all().map(i => i.json).filter(r => r && r.handle);

// Stock left per tier, from the staff "collected" + "prize" columns
const claimed = {};
for (const t of TIERS) claimed[t.key] = 0;
for (const r of all) {
  if (!r.collected || !r.prize) continue;
  const p = String(r.prize).toLowerCase();
  const t = TIERS.find(t => p.includes(t.key) || p.includes(t.name.toLowerCase()) || (t.key === 'tee' && p.includes('shirt')));
  if (t) claimed[t.key]++;
}

// Everyone who isn't disqualified is listed (staff look people up at the stand)
const rows = all.filter(r => !r.disqualified).map(r => ({
  ...r,
  total: (r.follows_zcash ? PTS.follow : 0) + (r.follows_webzero ? PTS.follow : 0) + (r.text_count || 0) * PTS.text + (r.photo_count || 0) * PTS.photo + (r.video_count || 0) * PTS.video
}));
rows.sort((a, b) => b.total - a.total || String(a.last_submitted || '').localeCompare(String(b.last_submitted || '')));
const scoring = rows.filter(r => r.total > 0).length;

const tierFor = (p) => TIERS.find(t => p >= t.pts) || null;
const nextFor = (p) => [...TIERS].reverse().find(t => p < t.pts) || null;

const ladder = TIERS.map(t => {
  const left = Math.max(0, t.qty - claimed[t.key]);
  return '<div class="tier' + (left === 0 ? ' gone' : '') + '"><div class="ti"><img src="' + ASSET + t.img + '" alt="' + esc(t.name) + '"></div>' +
    '<div class="tp">' + t.pts + '<span>PTS</span></div><div class="tn">' + esc(t.name) + '</div>' +
    '<div class="te">e.g. ' + esc(t.eg) + '</div><div class="tl">' + (left === 0 ? 'ALL CLAIMED' : left + ' LEFT') + '</div></div>';
}).join('');

let body = '';
rows.forEach((r, i) => {
  const tier = tierFor(r.total);
  const next = nextFor(r.total);
  const prevPts = tier ? tier.pts : 0;
  const pct = next ? Math.max(4, Math.round(((r.total - prevPts) / (next.pts - prevPts)) * 100)) : 100;
  const status = r.collected ? '<span class="badge done">COLLECTED</span>' : (tier ? '<span class="badge on">' + esc(tier.name) + ' UNLOCKED</span>' : '');
  const hint = next ? (next.pts - r.total) + ' pts to ' + esc(next.name) : 'Top prize unlocked';
  body += '<div class="row' + (i < 3 && r.total > 0 ? ' top' : '') + (r.total === 0 ? ' zero' : '') + '"><div class="rk">' + (i + 1) + '</div>' +
    '<div class="who"><a href="https://x.com/' + esc(r.handle) + '" target="_blank" rel="noopener">@' + esc(r.handle) + '</a>' +
    '<div class="bar"><i style="width:' + pct + '%"></i></div><div class="hint">' + hint + '</div></div>' +
    '<div class="st">' + status + '</div><div class="pt">' + r.total + '</div></div>';
});
if (!rows.length) body = '<div class="empty">No posts yet. Be the first to build in public.</div>';

const now = new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });

const css = `
*{box-sizing:border-box}html,body{margin:0;overflow-x:hidden;max-width:100%}
body{background:#FED216;color:#30559F;font-family:'Unbounded',system-ui,sans-serif;min-height:100vh;position:relative;overflow-x:hidden}
.bl,.br{position:absolute;top:0;bottom:0;width:72px;background:url(${ASSET}border) repeat-y right top/86px auto;z-index:1}
.bl{left:0}.br{right:0;transform:scaleX(-1)}
.wrap{position:relative;z-index:2;max-width:880px;margin:0 auto;padding:24px 100px 40px}
.orn{display:block;margin:0 auto;width:min(380px,70%)}
h1{margin:10px 0 4px;text-align:center;font-weight:800;font-size:clamp(34px,7.4vw,74px);line-height:1;color:#30559F;text-shadow:5px 5px 0 #E63C24}
.sub{text-align:center;font-weight:600;font-size:clamp(11px,1.6vw,14px);letter-spacing:.14em;color:#E63C24;margin:14px 0 22px}
.how{background:#30559F;color:#fff;text-align:center;padding:18px 20px;margin-bottom:16px}
.how b{color:#FED216}.how .l1{font-size:clamp(11px,1.7vw,15px);font-weight:600;color:#FED216;letter-spacing:.04em}.how .l2{font-size:clamp(15px,2.8vw,26px);font-weight:700;margin-top:6px}
.pts{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:26px}
.pts div{background:#E63C24;color:#fff;border-radius:16px;text-align:center;padding:12px 6px 14px;font-size:clamp(9px,1.4vw,12px);font-weight:600;letter-spacing:.06em}
.pts b{display:block;color:#FED216;font-size:clamp(28px,5vw,46px);font-weight:800;line-height:1.05}
h2{font-size:clamp(14px,2.2vw,20px);font-weight:800;letter-spacing:.08em;margin:0 0 12px;text-align:center}
.ladder{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:12px}
.tier{background:#fff;border-radius:18px;padding:12px 10px 14px;text-align:center}
.tier.gone{opacity:.45}
.ti{height:92px;display:flex;align-items:center;justify-content:center;margin-bottom:6px}.ti img{max-height:92px;max-width:100%}
.tp{font-size:clamp(26px,4.4vw,40px);font-weight:800;color:#E63C24;line-height:1}.tp span{font-size:.36em;margin-left:3px}
.tn{font-weight:700;font-size:clamp(12px,1.8vw,16px);margin-top:4px}
.te{font-family:system-ui,sans-serif;font-size:11px;color:#6b7aa8;margin-top:4px;min-height:28px}
.tl{display:inline-block;margin-top:6px;background:#FED216;color:#30559F;font-size:10px;font-weight:700;padding:4px 9px;border-radius:999px}
.rule{text-align:center;font-family:system-ui,sans-serif;font-size:12px;margin:0 0 14px}
.own{background:#E63C24;color:#fff;border-radius:16px;padding:12px 16px;margin:0 0 26px;text-align:center;font:600 13px system-ui,sans-serif;line-height:1.45}.own b{color:#FED216;margin-right:6px}
.board{background:#fff;border-radius:22px;padding:10px 8px}
.row{display:grid;grid-template-columns:44px 1fr auto 64px;align-items:center;gap:10px;padding:12px;border-bottom:1px solid #eef0f7}
.row:last-child{border-bottom:0}
.row.top{background:#FFF6CC;border-radius:14px;margin-bottom:4px}
.row.zero{opacity:.6}
.rk{font-weight:800;font-size:18px;color:#E63C24;text-align:center}
.who a{color:#30559F;text-decoration:none;font-weight:700;font-size:clamp(13px,2vw,17px);word-break:break-all}
.bar{height:6px;background:#eef0f7;border-radius:6px;margin:7px 0 4px;overflow:hidden}.bar i{display:block;height:100%;background:#E63C24}
.hint{font-family:system-ui,sans-serif;font-size:11px;color:#6b7aa8}
.badge{font-size:9px;font-weight:700;padding:5px 9px;border-radius:999px;white-space:nowrap}
.badge.on{background:#30559F;color:#FED216}.badge.done{background:#e6e8ef;color:#8a93ad}
.pt{text-align:right;font-weight:800;font-size:clamp(20px,3vw,28px)}
.empty{text-align:center;padding:40px 10px;font-weight:600}
.meta{text-align:center;font-family:system-ui,sans-serif;font-size:11px;opacity:.75;margin:14px 0 8px}
.wave{display:block;margin:18px auto 0;width:min(520px,80%)}
@media(max-width:640px){.bl,.br{width:30px;background-size:40px auto}.wrap{padding:16px 40px 30px}.ladder{grid-template-columns:repeat(2,1fr)}.row{grid-template-columns:30px 1fr 48px;gap:8px;padding:10px 8px}.st{display:none}}
`;

const html = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="30">' +
  '<title>Build in Public | Free Society Hack</title>' +
  '<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@600;700;800&display=swap" rel="stylesheet">' +
  '<style>' + css + '</style></head><body><div class="bl"></div><div class="br"></div><div class="wrap">' +
  '<img class="orn" src="' + ASSET + 'ornament" alt="">' +
  '<h1>BUILD IN<br>PUBLIC</h1><div class="sub">FREE SOCIETY HACK &middot; LIVE MERCH LEADERBOARD</div>' +
  '<div class="how"><div class="l1">POST YOUR OWN PHOTO OR VIDEO FROM THE HACK ON X</div><div class="l2">TAG <b>@ZCASH</b> + <b>@JOINWEBZERO</b></div></div>' +
  '<div class="pts"><div><b>' + PTS.video + '</b>PTS PER VIDEO</div><div><b>' + PTS.photo + '</b>PTS PER PHOTO</div><div><b>+' + PTS.follow + '</b>PER FOLLOW, CHECKED AT THE STAND</div></div>' +
  '<h2>POINTS TO UNLOCK</h2><div class="ladder">' + ladder + '</div>' +
  '<p class="rule">Max 3 photo and 3 video posts count. One prize per person, claimed at the merch stand while stocks last.</p>' +
  '<div class="own"><b>THE RULE</b>Your own content only: your photos, your videos, your words. Blank, copy-paste or low-effort posts don&#39;t count and can be removed from the leaderboard.</div>' +
  '<h2>LEADERBOARD</h2><div class="board">' + body + '</div>' +
  '<div class="meta">' + rows.length + ' builders listed &middot; ' + scoring + ' with points &middot; updated ' + esc(now) + ' IST &middot; refreshes every 30s</div>' +
  '<img class="wave" src="' + ASSET + 'wave" alt=""></div></body></html>';

return [{ json: { html } }];
