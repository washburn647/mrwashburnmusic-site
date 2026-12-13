# Donation Station

`/donate/`: what the site costs this month, how much of that is covered, where each dollar goes,
the funds, and past months. On the grown-ups side of the homepage, the place linking to
`/donate/` shows this month's costs covered as a small bar (`donateMeter` in `home/home.js`). A homepage
published before it gets the place from the repo (`NEW_PLACES` in `home/clean.js`).

## Where the numbers come from

Kyle keeps the book at `/studio/donate/`, in three tabs:

- **Months**: each month's costs (Claude, Cloudflare, the domain name by the month, and anything
  new) and the total donated that month, with "+ Add" for each gift. No donor names or details are
  kept anywhere on the site. "+ <next month>" copies the latest month's costs.
- **Seasons**: each season's charity (name and link). Winter is December to February, then spring,
  summer and fall. Its total is given at the end of the season.
- **Funds**: what the operating fund and the charity fund are for, in Kyle's words (blank uses
  `ABOUT` in `ledger.js`), and the operating fund's goals: what the site can do once the fund
  holds each amount. The page ticks the ones reached.

"Publish to site" puts the book on `/api/live/donate.json`; `donate/donate.json` is the repo's
copy (`tools/pull_live.py`). `/donate/?preview` shows the studio's draft.

## How donations are shared out (`book()` in `ledger.js`)

Each month, two stages:

1. The operating fund, until it holds this month's and next month's costs.
2. Everything past that: 45% operating fund, 45% the season's charity, 10% the Mr. Washburn
   Boat Fund.

Each month's costs are paid from the operating fund. A month not entered costs what the one before
it did, with nothing donated. A month short of its costs shows what's still to cover; Kyle pays
that.

## The Donate button

Opens `link` (https only), set in the studio. With no link, there's no button.
