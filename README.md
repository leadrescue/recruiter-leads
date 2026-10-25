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

The form is defined in one place: `FIELDS` in `src/lib/form-schema.ts`. Add, remove or reorder fields there. The
form, the server-side validation, the dashboard and the PDFs all follow it. Currently it covers sections 1-3 of the
original worksheet (name and identity) plus contact details. The later sections are not included yet.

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

Then:

- Put it behind **HTTPS** (most hosts do this for you). In production the app sends HSTS and `Secure` cookies.
- Point the host's health check at `/api/health`. It returns 200 when the database opens, and 503 if the key is missing.
- Run **exactly one** instance. Running two would split the data and the rate limits.
- Back up the volume (`/data/app.db`) regularly and keep the encryption key separately.
- If the host puts a proxy in front, make sure it sets `X-Forwarded-For` itself. Rate limiting uses that header.

## Before using it with real applicants

- Decide who owns the data, how long you keep it, and how an applicant can ask for deletion. Add a privacy notice and consent.
- There is no password reset, no way to deactivate or delete an account, and no audit log yet.
- If you are not an official Army channel, rename "Application worksheet" in `src/app/apply/[slug]/page.tsx` so applicants are
  not misled about who is collecting their information.
