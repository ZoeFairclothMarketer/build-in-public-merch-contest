# n8n setup

Everything runs on n8n: one data table and a few small workflows. Claude built all of these through the n8n connector.

## Data table: `Merch Leaderboard`

One row per builder, keyed by lowercase X handle.

| Column | Type | Filled by |
|---|---|---|
| handle | string | scanner |
| name | string | scanner |
| email | string | optional |
| follows_zcash, follows_webzero | boolean | staff at the stand (rename for your accounts) |
| text_links, photo_links, video_links | string (one URL per line) | scanner |
| text_count, photo_count, video_count | number | scanner (capped) |
| points | number | scanner |
| last_submitted | date | scanner (tie-break: first to reach the score wins) |
| verified | boolean | staff |
| collected | boolean | staff, at every hand-out |
| prize | string | staff, e.g. "Crocs" |
| staff_notes | string | staff |
| rejected_links | string | staff: paste a post link to remove it from the score for good |
| disqualified | boolean | staff: hides the row from the leaderboard |

## Workflows

1. **Scanner** (schedule, every 10 min): X recent search, then `scanner-score-posts.js`, then upsert into the table matched on `handle`.
2. **Leaderboard page** (GET webhook): get all rows, then `leaderboard-page.js`, then Respond to Webhook with the HTML (`Content-Type: text/html; charset=utf-8`, `Cache-Control: no-store`).
3. **First-post link** (GET webhook): redirect to `https://x.com/intent/post?text=%20%40ACCOUNT_A%20%40ACCOUNT_B`. Only the tags are filled in, so people write their own post.
4. **Asset server** (optional, GET webhook): serves the event artwork the leaderboard uses, stored as base64 in a second data table. A CDN works too.
5. **Impressions report** (manual, after the event): `impressions-report.js`.
6. **One-offs** as needed, e.g. a data table "update" matched on `handle` to disqualify someone. Archive them after running.

## X API

Pay-per-use X API v2 with an app Bearer Token, saved as an n8n **Bearer Auth** credential. Never paste the token into a chat, doc or page. Rotate it after the event. Recent search only covers the last 7 days, so keep the scanner running for the whole event.
