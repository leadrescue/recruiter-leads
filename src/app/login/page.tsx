import { redirect } from "next/navigation";
import { getCurrentRecruiter } from "@/lib/session";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  if (await getCurrentRecruiter()) redirect("/dashboard");
  return (
    <main className="container narrow">
      <h1>Recruiter sign in</h1>
      <p className="muted">Sign in to see the applications sent through your link.</p>
      <LoginForm />
    </main>
  );
}
