"use client";

import { useActionState } from "react";
import { resetRecruiterPassword, type ResetState } from "./actions";

export function ResetPasswordForm({ recruiterId, name }: { recruiterId: string; name: string }) {
  const [state, action, pending] = useActionState(resetRecruiterPassword.bind(null, recruiterId), {} as ResetState);
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm(`Reset the password for ${name}? Their current password stops working and they are signed out.`)) {
          event.preventDefault();
        }
      }}
    >
      <button type="submit" className="button secondary" disabled={pending}>
        {pending ? "Resetting..." : "Reset password"}
      </button>
      {state.error ? (
        <p role="alert" className="error">
          {state.error}
        </p>
      ) : null}
      {state.reset ? (
        <p role="status">
          New temporary password for {state.reset.email} (shown once, share it securely):{" "}
          <code>{state.reset.temporaryPassword}</code>
        </p>
      ) : null}
    </form>
  );
}
