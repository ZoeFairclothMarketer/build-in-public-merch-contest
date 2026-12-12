// n8n Code node: "Batch Tweet IDs" (one-off impressions report, run after the event)
// Workflow: Manual trigger -> Data table "get all rows" -> this Code node -> HTTP GET (one call per item):
//   GET https://api.x.com/2/tweets
//   ids          = {{ $json.ids }}
//   tweet.fields = public_metrics,created_at,author_id,attachments
//   expansions   = author_id,attachments.media_keys
//   media.fields = type
//   user.fields  = username,public_metrics
// Each response has data[].public_metrics (impression_count, like_count, retweet_count, reply_count,
// quote_count, bookmark_count) and errors[] for posts that were deleted or made private.
// Run it within a few days of the event, before posts disappear.

const ids = new Set();
const re = /status\/(\d+)/g;
for (const r of $input.all().map(i => i.json)) {
  if (r.disqualified) continue;
  for (const f of ['photo_links', 'video_links', 'text_links']) {
    let m; const s = String(r[f] || '');
    while ((m = re.exec(s)) !== null) ids.add(m[1]);
  }
}
const arr = [...ids];
const out = [];
for (let i = 0; i < arr.length; i += 100) out.push({ json: { ids: arr.slice(i, i + 100).join(',') } });
return out;
