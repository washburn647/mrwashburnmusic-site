# Song Burner on mrwashburnmusic.com

Served at `/songburner/`, to signed-in beta testers only (since beta 1.08): anyone
else gets the sign-in page, `gate/`, with Sign in and Apply for beta. Installable on
phones (Share > Add to Home Screen, or the browser's Install button) and works
offline once it has loaded once signed in.

## Where the code lives

- `src/Code.gs` is the app, the same single file that pastes into Apps Script.
  **Edit this one.** `src/DESIGN.md` and `src/SETUP.md` are its notes.
- `index.html`, `app.js`, `engine.js` are **generated** from it. After any edit:

      python tools/build_songburner.py

  then commit the source and the generated files together.
- `host.js` stands in for Google: a small SpreadsheetApp that keeps the four
  tabs (Songs, Attempts, Lists, Meta) in this browser's IndexedDB, and a
  `google.script.run` that runs the server half of Code.gs right in the page.
  Because of this the server code runs unchanged.
- `backup/` is the "Your data" page: download a backup, restore one, or move in
  from the Google Sheets version (File > Download > Microsoft Excel, then
  choose the .xlsx).
- `sw.js` keeps an offline copy of the app (not the data).
- `privacy/` and `terms/` are the beta's privacy notice and terms, open to everyone and
  linked from the sign-in page and Settings > Account. Change the date at the bottom of
  either when its wording changes.
- `account/` is where Sign in lands, behind Cloudflare Access. The Worker
  answers it too: a valid Access login there gets a 30-day session cookie of
  the site's own (`sb_session`, sent only to `/api/songburner/`). The cloud copy
  itself is `/api/songburner/` in `worker/index.js` (the Vault Durable Object),
  which reads that cookie, and the merging is in `host.js`.

## What is different from the Sheets version

- Songs and scores live on the device, not in a Google Sheet. Backups move them,
  and so does cloud sync for beta testers who sign in.
- Importing from a Google Doc songbook is not available; adding songs by hand
  and lyrics search are. A library moved in from Sheets keeps its per-song
  links back to the doc.
- Fonts are self-hosted, so nothing calls Google.

## Cloud sync (closed beta)

Testers sign in with Cloudflare Access (a code emailed to them), and their
library is kept in one private Durable Object each, named by a hash of their
email. Access guards only `songburner/account/`, where Sign in lands; the Worker
then gives the browser a 30-day session cookie of the site's own, and checks it
before serving the app's pages (`/songburner/`, `/songburner/backup/`) or
answering `/api/songburner/`. The scripts, fonts and icons stay plain files. The free Zero Trust plan allows 50 users, and Kyle's own studio
sign-in is one of them. Beta testers are 13 and up.

Switching it on, once, in the Cloudflare dashboard (Zero Trust; menu names as of
November 2026):

1. **Integrations > Identity providers > Add new identity provider >
   One-time PIN**, so testers sign in with an emailed code and need no account.
2. **Access controls > Applications > Create new application > Self-hosted and
   private > Add public hostname**: `mrwashburnmusic.com`, path
   `songburner/account`. Name it *Song Burner beta*. Only that path: the API
   must stay outside Access, because every Access application on the domain
   shares one login cookie and the studio's would get in the way (fixed in
   beta 1.01; the API checks the site's own session cookie instead).
3. Under **Access policies**, create an **Allow** policy that includes
   **Emails** and lists the testers. Inviting someone later is adding their
   address here. Login method: One-time PIN. Session duration: 1 month.
4. **Edit > Additional settings**: copy the **Application Audience (AUD) Tag**
   into `SONGBURNER_AUD` in `wrangler.jsonc` and deploy. It is not a secret.
   Until it is set, the Account card stays hidden and `/api/songburner/`
   answers 503.
5. Optional, to keep seats free: turn on seat expiration (Team & Resources >
   Users), so testers who stop using it give their seat back after a month.

**Beta requests.** Next to Sign in, "Apply for beta" asks for an email and a yes to
"I'm 13 or older". Requests wait in the studio (Song Burner > Testers). **Approve** puts the
address on the Song Burner application's Allow policy, then **Email them** opens a short
"you're in" email to send. Requests drop off once that person signs in, or on **Done**.
Each request also says if its notification email failed, and why.

Approve and Remove reach Cloudflare's API with a token of their own, set up once:

1. Cloudflare dashboard > My Profile > **API Tokens** > Create Token > Custom token.
   Permissions: Account > **Access: Apps and Policies** > Edit. Account Resources: your
   account. Nothing else.
2. In the Worker's **Settings > Variables and Secrets**, add it as a **Secret** named
   `CF_API_TOKEN`. Never in this repo.

To have requests emailed to you as well:

1. Set up the site's address, `mrwashburn@mrwashburnmusic.com`, with Email Routing
   (see "Email" in the main README). Your own inbox must be a verified destination.
2. In the Worker's **Settings > Variables and Secrets**, add `BETA_TO` as a **Secret**:
   your verified inbox exactly as Email Routing lists it (not the site's address).
3. `wrangler.jsonc` already has the `BETA_MAIL` binding and `BETA_FROM` (the site's
   address).

**Removing a tester:** **Remove** in the studio takes them off the Allow policy, deletes
their cloud copy and ends their session. Access keeps a sign-in it already gave out until it
runs out, so the Worker also refuses a new session for any Access sign-in made before the
removal (Sign in shows code `removed`). Let back in later with Approve, they sign in to Access
again (signing out of Access first if their old sign-in hasn't run out). To free their Zero
Trust seat, also remove them under **Team & Resources > Users**.

## Dashboard feed

For Kyle's second-screen dashboard (a page on his PC, not part of this site),
which shows the Fridge and the Counter. Signed in, open
`https://mrwashburnmusic.com/api/songburner/dashboard` and copy the `feed` link
into the dashboard's `config.js`. From then on, every sync also sends where each
song stands (title, artist, score, heat, rate; never lyrics), and the feed walks
that forward night by night to today, so it stays right between syncs. Anyone
with the link can read those titles and scores; `POST` to the same address for a
new link (the old one stops), `DELETE` to turn it off. Deleting the cloud copy
turns it off too. A tester who never turns it on stores nothing.

## In the studio

`/studio/songburner/` (behind the studio's Access login):

- **Testers**: a line per tester from the roster the Worker keeps (one more
  Vault, `songburner-roster`): email, first and last seen, and counts worked out
  at each sync (songs, runs, runs per day for 60 days, cloud size). Never a song,
  a lyric or a score. A tester who signed up before the roster existed appears
  the next time their app syncs.
- **Defaults**: the settings every tester starts from, published to
  `/api/live/songburner.json` as only what differs from the built-in values.
  `host.js` fetches them (and keeps the last copy for offline use), and the
  engine lays a tester's own settings over them. A tester's settings are stored
  as what they changed, so anything they never touched follows the defaults.
