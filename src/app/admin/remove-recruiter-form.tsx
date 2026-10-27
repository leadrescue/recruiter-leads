"use client";

import { useActionState, useState } from "react";
import { removeRecruiter, type RemoveState } from "./actions";

type Candidate = { readonly id: string; readonly name: string };

export function RemoveRecruiterForm({
  recruiterId,
  name,
  leadCount: loadedLeadCount,
  others,
}: {
  recruiterId: string;
  name: string;
  leadCount: number;
  others: readonly Candidate[];
}) {
  const [state, action, pending] = useActionState(removeRecruiter.bind(null, recruiterId), {} as RemoveState);
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState("");
  // The count from page load can be out of date. Whenever the server refuses, it reports the current count, which wins.
  const leadCount = state.leadCount ?? loadedLeadCount;
  const noun = leadCount === 1 ? "application" : "applications";

  if (!open) {
    return (
      <button type="button" className="button secondary" onClick={() => setOpen(true)}>
        Remove
      </button>
    );
  }

  const cancel = () => {
    setOpen(false);
    setTarget("");
  };

  return (
    <form action={action} className="stack" aria-label={`Remove ${name}`}>
      {leadCount > 0 ? (
        <>
          <p>
            {name} has {leadCount} {noun}. Choose another recruiter to move them to, or cancel.
          </p>
          {others.length === 0 ? (
            <p className="error">There is no other recruiter to move them to. Create another recruiter first.</p>
          ) : (
            <label className="field">
              <span>Move the applications to</span>
              <select name="reassignTo" value={target} onChange={(event) => setTarget(event.target.value)}>
                <option value="">Choose a recruiter</option>
                {others.map((other) => (
                  <option key={other.id} value={other.id}>
                    {other.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      ) : (
        <p>Remove {name}? Their application link will stop working and they will be signed out.</p>
      )}

      {state.error ? (
        <p role="alert" className="error">
          {state.error}
        </p>
      ) : null}

      <div className="bar">
        {leadCount > 0 ? (
          others.length > 0 ? (
            <button type="submit" className="button danger" disabled={pending || target === ""}>
              {pending ? "Removing..." : `Move ${leadCount} ${noun} and remove ${name}`}
            </button>
          ) : null
        ) : (
          <button type="submit" className="button danger" disabled={pending}>
            {pending ? "Removing..." : `Yes, remove ${name}`}
          </button>
        )}
        <button type="button" className="button secondary" onClick={cancel} disabled={pending}>
          Cancel
        </button>
      </div>
    </form>
  );
}
