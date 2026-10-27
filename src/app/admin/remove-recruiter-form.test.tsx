// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("./actions", () => ({ removeRecruiter: vi.fn() }));

import { removeRecruiter } from "./actions";
import { RemoveRecruiterForm } from "./remove-recruiter-form";

const others = [
  { id: "bob-id", name: "Bob Recruiter" },
  { id: "cat-id", name: "Cat Recruiter" },
];

const action = vi.mocked(removeRecruiter);

beforeEach(() => {
  action.mockReset();
  action.mockResolvedValue({});
});
afterEach(cleanup);

function show(props: Partial<Parameters<typeof RemoveRecruiterForm>[0]> = {}) {
  return render(
    <RemoveRecruiterForm recruiterId="alice-id" name="Alice Recruiter" leadCount={0} others={others} {...props} />,
  );
}

describe("RemoveRecruiterForm", () => {
  test("starts as a single Remove button, with nothing destructive on screen", () => {
    show();
    expect(screen.getByRole("button", { name: "Remove" })).toBeTruthy();
    expect(screen.queryByText(/signed out/i)).toBeNull();
  });

  test("asks for confirmation before anything is sent", () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(screen.getByText(/Remove Alice Recruiter\?/)).toBeTruthy();
    expect(screen.getByText(/application link will stop working/i)).toBeTruthy();
    expect(action).not.toHaveBeenCalled();
  });

  test("Cancel closes the confirmation without sending anything", () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByText(/Remove Alice Recruiter\?/)).toBeNull();
    expect(screen.getByRole("button", { name: "Remove" })).toBeTruthy();
    expect(action).not.toHaveBeenCalled();
  });

  test("confirming removes a recruiter who has no leads", async () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, remove Alice Recruiter" }));
    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    const [recruiterId, , formData] = action.mock.calls[0];
    expect(recruiterId).toBe("alice-id");
    expect(formData.get("reassignTo")).toBeNull();
  });

  test("a recruiter with leads must choose where the applications go, or cancel", () => {
    show({ leadCount: 3 });
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(screen.getByText(/has 3 applications/)).toBeTruthy();
    const choose = screen.getByLabelText(/Move the applications to/i) as HTMLSelectElement;
    expect([...choose.options].map((o) => o.textContent)).toEqual(["Choose a recruiter", "Bob Recruiter", "Cat Recruiter"]);
    expect(screen.getByRole("button", { name: /Cancel/ })).toBeTruthy();
  });

  test("the applications cannot be deleted from here: there is no delete-them option", () => {
    show({ leadCount: 3 });
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(screen.queryByText(/delete (the )?applications/i)).toBeNull();
    expect(screen.queryByRole("button", { name: "Yes, remove Alice Recruiter" })).toBeNull();
  });

  test("the confirm button stays disabled until a recruiter is chosen", () => {
    show({ leadCount: 3 });
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    const confirm = screen.getByRole("button", { name: /Move 3 applications and remove Alice Recruiter/ }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/Move the applications to/i), { target: { value: "cat-id" } });
    expect(confirm.disabled).toBe(false);
  });

  test("sends the chosen recruiter along with the removal", async () => {
    show({ leadCount: 3 });
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    fireEvent.change(screen.getByLabelText(/Move the applications to/i), { target: { value: "cat-id" } });
    fireEvent.click(screen.getByRole("button", { name: /Move 3 applications and remove Alice Recruiter/ }));
    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    const [recruiterId, , formData] = action.mock.calls[0];
    expect(recruiterId).toBe("alice-id");
    expect(formData.get("reassignTo")).toBe("cat-id");
  });

  test("uses the singular for one application", () => {
    show({ leadCount: 1 });
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(screen.getByText(/has 1 application\b/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Move 1 application and remove Alice Recruiter/ })).toBeTruthy();
  });

  test("with leads but nobody to move them to, it says so and only allows cancel", () => {
    show({ leadCount: 2, others: [] });
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(screen.getByText(/no other recruiter/i)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /and remove/i })).toBeNull();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
  });

  test("when leads arrived after the page loaded, the refusal switches to the reassign picker", async () => {
    action.mockResolvedValueOnce({ error: "Alice Recruiter has 2 applications. Choose another recruiter.", leadCount: 2 });
    show({ leadCount: 0 });
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, remove Alice Recruiter" }));

    const choose = (await screen.findByLabelText(/Move the applications to/i)) as HTMLSelectElement;
    expect(screen.queryByRole("button", { name: "Yes, remove Alice Recruiter" })).toBeNull();
    const confirm = screen.getByRole("button", { name: /Move 2 applications and remove Alice Recruiter/ }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);

    fireEvent.change(choose, { target: { value: "bob-id" } });
    fireEvent.click(confirm);
    await waitFor(() => expect(action).toHaveBeenCalledTimes(2));
    expect(action.mock.calls[1][2].get("reassignTo")).toBe("bob-id");
  });

  test("a later refusal keeps the picker on the latest count", async () => {
    action.mockResolvedValueOnce({ error: "Choose another recruiter to receive the applications.", leadCount: 4 });
    show({ leadCount: 1 });
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    fireEvent.change(screen.getByLabelText(/Move the applications to/i), { target: { value: "bob-id" } });
    fireEvent.click(screen.getByRole("button", { name: /Move 1 application and remove Alice Recruiter/ }));
    expect(await screen.findByRole("button", { name: /Move 4 applications and remove Alice Recruiter/ })).toBeTruthy();
  });

  test("shows what the server said when it refuses", async () => {
    action.mockResolvedValue({ error: "The last admin cannot be removed." });
    show();
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, remove Alice Recruiter" }));
    expect((await screen.findByRole("alert")).textContent).toContain("The last admin cannot be removed.");
  });
});
