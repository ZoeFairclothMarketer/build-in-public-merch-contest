# Build in Public merch contest

A merch contest where all people have to do is post on X. No sign-up, no log-in, no form: every post that tags the event's accounts is found automatically, scored, and shown on a live leaderboard. To collect their merch, people just tell the stand their X handle.

Built in 24 hours with Claude for **Free Society Hack** (Mumbai, 4 to 5 November 2026, with Zcash and Bitrefill) by [Zoe Faircloth](https://x.com/ZoeCatherineF).

**Visual step-by-step guide (slides):** https://claude.ai/artifact/T3tQSEpBv5bwBDnfqo642B

## Results

| | |
|---|---|
| Builders who posted and earned points | 110 |
| Posts tagging @zcash and @joinwebzero | 148 |
| Impressions on posts still live | 30,000+ |
| Engagement rate | 3.8% |
| Reached a prize tier | 68 (against 150 items) |

Impressions are a minimum: 43 posts were later deleted or made private. One negative post was disqualified and is left out of every figure.

## How it works

```mermaid
flowchart LR
  A[Builders post on X<br/>tagging both accounts] --> B[n8n scanner<br/>every 10 min]
  B --> C[(Data table<br/>one row per builder)]
  C --> D[Live leaderboard page<br/>behind a QR code]
  D --> E[Merch stand<br/>staff check and hand out]
  E -->|tick collected| C
```

## The process, step by step

1. **Set the prizes as a points ladder.** Crocs 10+ points (45), T-shirt 8+ (40), passport holder 5+ (40), ZEC 3+ (25). Show top prizes, not a ranking.
2. **Score the effort.** 1 point per follow (checked at the stand), 2 per text post, 3 per photo, 5 per video, max 3 of each type. Own creative content only.
3. **Find the posts automatically.** X API v2 recent search every 10 minutes, scored into an n8n data table. See [`n8n/`](n8n/).
4. **Live leaderboard behind a QR code.** Lists everyone, shows tiers and stock left, refreshes every 30 seconds.
5. **Print the posters.** Get Merch sign and points ladder (A3), leaderboard QR, first-post QR that opens X with only the tags filled in.
6. **Run the stand from the leaderboard.** Look up the handle, tick follows, hand out the prize, tick collected.
7. **Moderate and tune live.** Reject low-effort posts, disqualify negative ones, lower thresholds without reprinting.
8. **Measure afterwards.** Look up every credited post for impressions and engagement within a few days.

## The prompts we used

We built everything by talking to Claude, with the **n8n** and **Figma** connectors and **Claude in Chrome**. These are the real prompts, tidied up.

**Planning**
- "For our hackathon I need a merch contest. We only have 150 pieces: 45 Crocs, 40 T-shirts, 40 passport holders and some ZEC. We'll print a QR code at the merch stand. How would you implement this easily?"
- "Submitting tweets is a tedious task nobody will do. There must be another way?"
- "Do we have to use a hashtag? They're so outdated. Just track posts that tag @joinwebzero and @zcash."
- "These points are too strict. Two follows, one video and one photo should be enough for a prize."

**Building the tracking**
- "Build it in n8n: scan X every 10 minutes for posts tagging @zcash and @joinwebzero, score them into a data table and serve a live leaderboard page."
- "Open X in my browser and help me set up the API. Tell me where to find the key." (You pay and paste the key into n8n yourself.)
- "Make one tweet without a photo worth 2 points. Don't change any designs that are already printed."
- "List everyone on the leaderboard, not just the top 10. We check their points at the stand."

**Posters and page design**
- "Go into the Posters Figma and make a Get Merch sign in the hack design. Title it BUILD IN PUBLIC & GET MERCH and say 'top prizes', not 'top 45'."
- "Design the leaderboard as BUILD IN PUBLIC using our event's Figma board, and make a poster showing how many points each prize needs."
- "Add a QR code that opens a first post tagging @joinwebzero @zcash. Don't prefill the text; say in the rules that blank or non-creative posts don't count."
- "Export everything for print in a zip: A4 by default, A3 for the merch posters, print size in each file name."

**Running and measuring**
- "I just posted, why isn't it showing on the leaderboard?"
- "Lots of people did the template posts. Why did only five get points?"
- "How many people used the leaderboard in the last 24 hours?"
- "How successful was the merch contest, based on submissions and the impressions of each post? Remove the negative post and disqualify him."

## What we'd change

- Have X API access and the scanner live well before doors open.
- Make the first prize tier one genuine post plus a follow away.
- Weight photos at least as high as video.
- Set an event start time, and tick "collected" at every hand-out.

## Use it with Claude

[`skill/SKILL.md`](skill/SKILL.md) is a Claude skill with the whole playbook. Add it to Claude and ask: "Set up a Build in Public merch contest for my event."

## Repo contents

- `skill/SKILL.md`: the Claude skill
- `n8n/README.md`: data table schema and workflow wiring
- `n8n/scanner-score-posts.js`: the scoring code
- `n8n/leaderboard-page.js`: the leaderboard page
- `n8n/impressions-report.js`: the post-event reach report
