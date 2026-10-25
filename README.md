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

## Before using it with real applicants

- Serve it over **HTTPS only**. The session cookie is `Secure` in production.
- Decide who owns the data, how long you keep it, and how an applicant can ask for deletion. Add a privacy notice and consent.
- Run behind one instance. SQLite and the in-memory rate limiter are not shared across servers.
- Back up `data/app.db` and the encryption key separately.
- There is no password reset, no way to deactivate or delete an account, and no audit log yet.
- If you are not an official Army channel, rename "Application worksheet" in `src/app/apply/[slug]/page.tsx` so applicants are
  not misled about who is collecting their information.
