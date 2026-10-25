"use client";

import { useActionState } from "react";
import { createRecruiter, type CreateState } from "./actions";

export function CreateRecruiterForm() {
  const [state, action, pending] = useActionState(createRecruiter, {} as CreateState);
  const values = state.values ?? {};

  return (
    <div className="stack">
      {state.created ? (
        <div role="status" className="card stack">
          <h2>Created {state.created.name}</h2>
          <p>
            Application link: <code>/apply/{state.created.slug}</code>
            <br />
            Sign in email: <code>{state.created.email}</code>
          </p>
          {state.created.temporaryPassword ? (
            <p>
              Temporary password (shown once, share it securely): <code>{state.created.temporaryPassword}</code>
            </p>
          ) : null}
        </div>
      ) : null}

      <form action={action} className="card stack">
        <h2>Add a recruiter</h2>
        <label className="field">
          <span>Name</span>
          <input name="name" required maxLength={100} defaultValue={values.name ?? ""} />
        </label>
        <label className="field">
          <span>Email (their sign-in)</span>
          <input name="email" type="email" required maxLength={200} autoComplete="off" defaultValue={values.email ?? ""} />
        </label>
        <label className="field">
          <span>Link name</span>
          <input name="slug" maxLength={40} placeholder="Leave blank to use their name" defaultValue={values.slug ?? ""} />
          <small className="muted">Their application link will be /apply/this-name. Lowercase letters, digits and hyphens.</small>
        </label>
        <label className="field">
          <span>Password</span>
          <input name="password" type="password" minLength={10} autoComplete="new-password" placeholder="Leave blank to generate one" />
        </label>
        <label className="field">
          <span>Role</span>
          <select name="role" defaultValue={values.role ?? "recruiter"}>
            <option value="recruiter">Recruiter</option>
            <option value="admin">Admin (can add recruiters)</option>
          </select>
        </label>
        {state.error ? (
          <p role="alert" className="error">
            {state.error}
          </p>
        ) : null}
        <button type="submit" className="button" disabled={pending}>
          {pending ? "Creating..." : "Create recruiter"}
        </button>
      </form>
    </div>
  );
}
