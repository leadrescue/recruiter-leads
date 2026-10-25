"use client";

import { useActionState } from "react";
import { statusLabel } from "@/lib/format";
import { STATUSES, type LeadStatus } from "@/lib/types";
import { deleteLead, updateLead, type UpdateState } from "../../actions";

export function LeadEditor({ id, status, notes }: { id: string; status: LeadStatus; notes: string }) {
  const [state, action, pending] = useActionState(updateLead.bind(null, id), {} as UpdateState);
  return (
    <>
      <form action={action} className="card stack">
        <h2>Follow-up</h2>
        <label className="field">
          <span>Status</span>
          <select key={status} name="status" defaultValue={status}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusLabel(s)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Notes (only you can see these)</span>
          <textarea key={notes} name="notes" rows={5} maxLength={5000} defaultValue={notes} />
        </label>
        {state.error ? (
          <p role="alert" className="error">
            {state.error}
          </p>
        ) : null}
        {state.message ? <p role="status">{state.message}</p> : null}
        <button type="submit" className="button" disabled={pending}>
          {pending ? "Saving..." : "Save"}
        </button>
      </form>

      <form
        action={deleteLead.bind(null, id)}
        onSubmit={(event) => {
          if (!window.confirm("Delete this lead permanently? This cannot be undone.")) event.preventDefault();
        }}
      >
        <button type="submit" className="button danger">
          Delete lead
        </button>
      </form>
    </>
  );
}
