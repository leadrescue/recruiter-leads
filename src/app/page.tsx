import Link from "next/link";

export default function Home() {
  return (
    <main className="container narrow">
      <h1>Recruiter Leads</h1>
      <p className="muted">
        Each recruiter has a private application link and a dashboard that shows only their own leads, with a PDF for every
        response.
      </p>
      <p>
        <Link className="button" href="/login">
          Recruiter sign in
        </Link>
      </p>
    </main>
  );
}
