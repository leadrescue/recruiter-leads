# Recruiter Leads

Each recruiter gets their own application link, a private dashboard that shows only their own leads, and a PDF of every
response (one per lead, or all at once).

- Applicants open `/apply/<recruiter-slug>` and fill in the form.
- Recruiters sign in at `/login` and see only the leads sent through their link.
- Every lead has a PDF; the dashboard also exports all of a recruiter's leads as one PDF.

## Setup

```bash
npm install
cp .env.example .env.local
# put a key in .env.local: openssl rand -hex 32
npm run user:create -- --name "Jane Smith" --email jane@example.com --slug jane-smith
npm run dev
```

Create your **first account as an admin** from the command line (`--role admin`). After that, add recruiters from the
admin screen instead (see below). `user:create` prints a temporary password once. Set `NEW_USER_PASSWORD` to choose your
own instead.

## Admin screen

Admins see an **Admin** button on their dashboard that opens `/admin`. There they can:

- Add a recruiter with a name and email. The application link name is made from the name unless you type one, and a
  temporary password is generated and shown **once** unless you set one.
- Make someone an admin or a recruiter.
- See every account with its application link and how many applications it has received.
- **Reset a password.** The **Reset password** button gives that person a new temporary password (shown once) and signs
  them out everywhere. It is the way back in when a password is lost. You cannot reset your own password here, so keep a
  second admin account as a backup.

- **Remove a recruiter.** Asks you to confirm first. Their application link stops working and they are signed out
  everywhere. If they have applications, nothing is deleted: you must pick another recruiter to move them to (the
  recruiter's private notes move with each application), or cancel. You cannot remove your own account, and the last
  admin can never be removed. The removed person's email and link name can be used again afterwards.

**Reset is powerful:** whoever knows the new temporary password can sign in as that recruiter and read their
applicants, so an admin who resets a password can effectively read that recruiter's leads. Only make trusted people
admins, and tell the recruiter when you reset theirs. Each reset is written to the server log (who reset whom, never the
password).

Admins can see **counts only**, never other recruiters' applications. Non-admins get a 404 for `/admin`, and the create
action checks the admin role itself.

Open `http://localhost:3000/apply/jane-smith` for the applicant form and `http://localhost:3000/login` for the dashboard.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build && npm start` | Production build and server |
| `npm test` | Unit tests (crypto, validation, data store, PDF, rate limiting) |
| `npm run user:create` | Create a recruiter or admin account |

## Changing the form

The form covers the complete enlistment questionnaire: 17 steps, about 860 fields, of which about 295 are Yes/No
screening questions. It is defined as data in `src/lib/form-content/` (one file per group of sections, tied together in
`index.ts`). The step-by-step form, the server-side validation, the recruiter's lead page and the PDFs all follow it,
so editing the definition is enough.

- **Conditional questions.** A field can appear only when an earlier answer says so (for example the sex-specific
  medical questions, follow-up details after a "Yes", or the spouse step). Hidden answers are never required and are
  never stored.
- **Keys are permanent.** Every question has a key that is stored with each submission. Fix wording freely, but add new
  questions at the end of a list and never reorder or rename keys, or older applications will no longer line up.
- **ID numbers are not collected online.** The Social Security number, driver's license, passport number, Selective
  Service number and spouse or relatives' document numbers are left out on purpose; applicants bring those documents to
  their appointment. A test fails if anyone adds a question like that.
- Applicants' answers stay in their browser until the final submit, so no half-finished drafts are stored.
- **Repeated groups** (residences, jobs, prior service, foreign visits, schools, relatives, previous names, charges, other
  names) show one entry at first, with "+ Add another ..." below it and a Remove button on every extra entry. Their
  sizes live in `REPEAT_SETS` (`src/lib/form-content/repeats.ts`) and each entry is built with `slots(...)`, which tags
  its fields. Entries that are not shown are not rendered, so they are never validated or sent. Never renumber an entry
  or lower a `max`: the keys inside are stored with every submission, and a test pins them.
- **References.** All three references are required, except each one's email and home phone. Use "NMN" for no middle name.
- **The final submit is a plain endpoint (`POST /api/apply/<slug>`), not a server action.** A server action's identity
  changes with every deployment, so a form opened before a deploy would crash on submit and lose the answers. The
  endpoint's address never changes, and if sending fails for any reason the page keeps the answers and shows a message.

## Security notes

- **Encrypted at rest.** Answers and notes are encrypted with AES-256-GCM using `APP_ENCRYPTION_KEY`. **Back the key up.**
  If it is lost, the stored applications cannot be read.
- **Isolation.** Every lead query is scoped by the signed-in recruiter, not by an ID from the browser. Another
  recruiter's lead, or its PDF, returns 404.
- **Passwords** are hashed with scrypt. Login is rate limited, and unknown emails get the same message as wrong passwords.
- **Sessions** use random tokens in an HttpOnly cookie. Only a hash is stored on the server.
- **The form** is rate limited and has a honeypot field. It tells applicants not to enter SSNs or ID numbers.
- Private pages are sent with `Cache-Control: no-store`.

## Deploying

The app keeps its data in a SQLite file, so it needs a host with a **persistent disk** and **one running instance**.
Serverless platforms such as Vercel, Netlify or Cloudflare Workers will lose the data, so do not use them. Any host that
runs a Docker container with a volume works (Fly.io, Railway, a VPS, and so on).

The included `Dockerfile` builds a small image that runs as a non-root user and listens on port 3000.

```bash
docker build -t recruiter-leads .
docker run -d --name recruiter-leads -p 3000:3000 \
  -v recruiter-leads-data:/data \
  -e APP_ENCRYPTION_KEY="$(openssl rand -hex 32)" \
  -e BOOTSTRAP_ADMIN_EMAIL=you@example.com \
  -e BOOTSTRAP_ADMIN_PASSWORD='a long unique password' \
  recruiter-leads
```

The line above makes a new key each time you run it, which is fine for a first try but means you must **save the key**:
use the same value on every start, or the stored applications cannot be decrypted.

On your real host, set these as secrets in its settings instead of typing them on a command line:

| Setting | Purpose |
| --- | --- |
| `APP_ENCRYPTION_KEY` | 64 hex characters. Required. Back it up somewhere other than the server. |
| `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` | Creates the first admin on first start, only while there are no accounts. **Remove them after the first start.** `BOOTSTRAP_ADMIN_NAME` is optional. |
| `DATABASE_PATH` | Already `/data/app.db` in the image. Mount your volume at `/data`. |
| `PUBLIC_ORIGIN` | Optional. Your public address, e.g. `https://apply.example.com`. Used for the application link on the dashboard. Without it the link follows the address the recruiter's browser is on. |
| `TRUSTED_PROXY_HOPS` | Optional. Number of reverse proxies in front of the app. Default `0`. See below. |

Then:

- Put it behind **HTTPS** (most hosts do this for you). In production the app sends HSTS, and the session cookie is
  marked `Secure` whenever the request arrived over HTTPS (it follows `X-Forwarded-Proto`), so sign-in also works if you
  test over plain HTTP.
- Point the host's health check at `/api/health`. It returns 200 when the database opens, and 503 if the key is missing.
- Run **exactly one** instance. Running two would split the data and the rate limits.
- Back up the volume (`/data/app.db`) regularly and keep the encryption key separately.
- **Rate limiting and proxies.** Rate limits are keyed on the address that actually connected to the app. A client can
  send any `X-Forwarded-For` it likes, so that header is ignored by default. If a reverse proxy sits in front (most hosts
  do), every visitor would look like the proxy, so set `TRUSTED_PROXY_HOPS` to the number of proxies (usually `1`). The
  app then trusts only the entry the nearest proxy added, counted from the right.

### Deploying on Railway

`railway.json` already tells Railway to build the `Dockerfile`, health check `/api/health` and run one instance. Railway
needs these settings on the service, plus a **volume mounted at `/data`**:

| Setting | Value on Railway |
| --- | --- |
| `APP_ENCRYPTION_KEY` | 64 hex characters (`openssl rand -hex 32`). Back it up outside Railway. |
| `TRUSTED_PROXY_HOPS` | **`2`**. Railway's edge replaces `X-Forwarded-For` and adds your visitor's address followed by one of its own proxy addresses, so the visitor is the second entry from the right. A value of `1` would key every visitor to Railway's proxy. |
| `PUBLIC_ORIGIN` | Your public address, e.g. `https://your-app.up.railway.app` |
| `RAILWAY_RUN_UID` | `0`. Railway mounts volumes owned by root, and the app needs to write to `/data`. |
| `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` | First admin. **Delete both after you have signed in once.** |

Railway rejects a Dockerfile `VOLUME` instruction, so the image does not declare one. Mount a volume yourself (`docker run -v`
or a Railway volume) or the database will not survive a restart.

## Before using it with real applicants

- The form collects **medical, mental health (including self-harm and suicide history), drug use, criminal and
  financial history**. Treat every lead as highly sensitive: limit who gets recruiter accounts, and set a retention and
  deletion policy before launch.
- The first step contains a Fair Credit Reporting authorization and a penalties acknowledgment, copied from the source
  questionnaire. Have a lawyer confirm that wording is appropriate for your organization before collecting real consent.
- The medical step shows the 988 Suicide & Crisis Lifeline next to the self-harm questions. Keep that.

- Decide who owns the data, how long you keep it, and how an applicant can ask for deletion. Add a privacy notice and consent.
- Admins can reset a password, but there is no self-service "forgot password", no way to deactivate an account
  without removing it, and no audit log beyond the server log yet.
- If you are not an official Army channel, rename "Application worksheet" in `src/app/apply/[slug]/page.tsx` so applicants are
  not misled about who is collecting their information.
