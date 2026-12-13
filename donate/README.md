# Donation Station

`/donate/`: what the site costs this month, how much of that is covered, where each dollar goes,
the funds, and past months. On the grown-ups side of the homepage, the place linking to
`/donate/` shows this month's costs covered as a small bar (`donateMeter` in `home/home.js`).

## Where the numbers come from

Kyle keeps the book at `/studio/donate/`. Each month has its costs (Claude, Cloudflare, the domain
name by the month, and anything new), its charity (name and link), and the total donated that
month. No donor names or details are kept anywhere on the site. "+ <next month>" copies the latest
month's costs and charity. "Publish to site" puts the book on `/api/live/donate.json`;
`donate/donate.json` is the repo's copy (`tools/pull_live.py`). `/donate/?preview` shows the
studio's draft.

## How donations are shared out (`book()` in `ledger.js`)

Each month, in order:

1. This month's costs, after what the operating fund already held for them.
2. Next month's costs, set aside in the operating fund (as far as it doesn't hold them yet).
3. Everything past that: 45% operating fund, 45% the month's charity (given at the end of the
   month), 10% the Mr. Washburn Boat Fund.

A month not entered costs what the one before it did, with nothing donated. A month short of its
costs shows what's still to cover; Kyle pays that.

## The Donate button

Opens `link` (https only), set in the studio. With no link, there's no button.
