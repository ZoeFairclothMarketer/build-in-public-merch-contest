---
name: build-in-public-merch-contest
description: Set up and run a Build in Public merch contest at an event: builders earn prizes for X posts tagging sponsor accounts, auto-scored into a live leaderboard.
---

# Build in Public merch contest

A playbook first run at Free Society Hack (Mumbai, Nov 2026, with Zcash and Bitrefill). Builders earn merch by posting about the event on X. A scanner finds the posts automatically, scores them into a data table, and a live leaderboard page shows who has reached which prize. Staff hand out prizes at a stand.

Result of the first run: 110 builders posted, 148 posts, about 30,000 impressions on live posts, 3.8% engagement, 68 people reached a prize tier against 150 items.

Reference code for the n8n nodes is in this repo's `n8n/` folder.

## Before starting, ask for (only what is missing)

1. Event name, dates, timezone and start time (for EVENT_START).
2. Prizes and stock per item.
3. The X accounts posts must tag (usually the organiser plus the main sponsor). No hashtag.
4. Accounts to exclude from scoring (organisers, sponsors).
5. Where the event's visual design lives (Figma file or brand assets).
6. Whether the person already has X API access and an n8n instance.

## Core design decisions (keep these)

- No submission form. Nobody pastes links during a hackathon. Scan X automatically.
- No hashtag. Tagging two accounts is enough and less dated.
- A points ladder of prize tiers, not a ranking. Show "top prizes", never "top 45".
- Do not prefill a tweet. Rule on every poster: own creative content only; blank or non-creative posts are not accepted. The first-post QR opens X with only the two @handles filled in.
- The leaderboard lists everyone who scored (staff need to look anyone up), not a top 10.
- Every QR code points to a URL you control (an n8n webhook), so scoring and pages can change after printing.

## Default scoring (tune to stock)

| Action | Points | Notes |
|---|---|---|
| Follow each tagged account | 1 each | Ticked by staff at the stand |
| Text-only post | 2 | |
| Photo post | 3 | Weight at least as high as video next time |
| Video post | 5 | |

Cap: 3 posts of each type per person. Tie-break: whoever reached the score first (tweet ID snowflake time: `(id >> 22) + 1288834974657`).

Thresholds used (150 items): ZEC 3+ (25), Passport holder 5+ (40), T-shirt 8+ (40), Crocs 10+ (45). Make the first tier reachable with one genuine post plus a follow. Aim for qualifiers to roughly match stock.

## Step by step

### 1. Data table (n8n)
One row per builder, keyed by lowercase X handle. Columns: handle, name, email, follows_a (bool), follows_b (bool), text_links, photo_links, video_links (newline-separated URLs), text_count, photo_count, video_count, points, last_submitted (date), and staff columns: verified, collected (bool), prize, staff_notes, rejected_links, disqualified (bool).

### 2. X API
Pay-per-use X API v2 with an app Bearer Token. The person signs up, pays and generates the token themselves. Store it only as an n8n httpBearerAuth credential. Never ask for it in chat; if it gets pasted, tell them to rotate it after the event. Recent search covers only the last 7 days.

### 3. Scanner workflow (n8n, every 10 minutes)
Schedule trigger, then HTTP GET `https://api.x.com/2/tweets/search/recent` with:
- query: `@acctA @acctB -is:retweet -is:reply -from:acctA -from:acctB -from:sponsor` (excluding replies matters: without it replies flood the text score)
- max_results 100, tweet.fields created_at,author_id,attachments, expansions attachments.media_keys,author_id, media.fields type, user.fields username,name
- pagination on meta.next_token, up to 10 pages

Then get all table rows (executeOnce) and a Code node (`n8n/scanner-score-posts.js`) that, per author: classifies each tweet as video, photo (photo or animated_gif) or text; merges with links already stored; removes any ID in rejected_links; dedupes across types (video beats photo beats text); sorts by time and caps each type; computes points including the staff-ticked follows; skips unchanged rows; outputs upserts. Then a data table upsert matched on handle. Set the EVENT_START constant so pre-event posts don't count.

### 4. Leaderboard page (n8n webhook, GET)
Reads the table, drops disqualified rows, sorts by points then last_submitted, and returns a branded HTML page (`n8n/leaderboard-page.js`): prize tiers with stock left (from collected + prize), every builder with points and tier reached, zero-point rows greyed out, meta line "N builders listed, M with points", auto-refresh every 30 seconds. Style it from the event's Figma. Serve images from a small asset webhook (base64 in a data table) or a CDN. Check it on mobile: keep decorative borders inside the viewport (overflow-x hidden).

### 5. First-post link (n8n webhook)
Redirects to `https://x.com/intent/post?text=%20%40acctA%20%40acctB` so people write their own content.

### 6. Posters (Figma, in the event's look)
1. Get Merch sign (A3): two QR codes, "Open X and get started" and "Check the leaderboard", plus the rules box.
2. Points ladder (A3): what each post is worth and points per prize.
3. Leaderboard QR only, for walls and tables.
4. First-post QR.
Build QR codes as vectors and export print files at print resolution, with the print size in each file name.

### 7. At the stand
Look up the handle on the leaderboard, check both follows and tick them, hand out the highest tier reached while stock lasts, then tick collected and fill prize. Make the collected tick non-negotiable: without it there is no record of who got what.

### 8. Moderate and tune live
- Low-effort post: paste its link into rejected_links; it drops out next scan and never returns.
- Negative or abusive post: set disqualified; the row vanishes from the leaderboard. Use a one-off n8n workflow with a data table update matched on handle, run it, then archive it.
- Too few qualifying: lower thresholds or add an easier scoring path in the scanner code. No reprint needed.
- Template posts the organisers asked people to write still count.

### 9. Measure afterwards (within a few days, before deletions)
One-off n8n workflow (`n8n/impressions-report.js`): read all rows, extract tweet IDs from the link columns (skip disqualified), batch 100 IDs per call to `GET https://api.x.com/2/tweets?ids=...&tweet.fields=public_metrics,created_at,author_id,attachments&expansions=author_id,attachments.media_keys&media.fields=type&user.fields=username,public_metrics`. Report builders, posts, live vs deleted, impressions, likes, reposts, replies, quotes, engagement rate, and impressions by post type (total, average, median), plus how many reached each prize tier versus stock. Flag outliers: one viral or negative post can dominate the totals; exclude negative ones if asked. Note that impressions are a minimum because deleted posts can't be counted. Also offer leaderboard page-view stats from n8n executions, noting auto-refresh inflates them.

## Lessons from the first run

- Have X API access and the scanner live well before doors open.
- Make the first prize tier one genuine post plus a follow away; many people stopped at 2 points.
- Weight photos at least as high as video; photos reached slightly more people per post.
- Set EVENT_START, and tick collected at every hand-out.
- Rotate the API key after the event.

## Guardrails

- The person does any payment, sign-up and token generation; Claude never types credentials or pays.
- Never put API keys in chat, docs or page code; only in n8n credentials.
- Announcement emails about the contest go to a specific segment or guest list, never all subscribers; state the audience and count before sending.
- No em dashes in any copy.
