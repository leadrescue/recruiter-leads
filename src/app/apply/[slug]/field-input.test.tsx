// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import type { FieldDef, FieldType } from "@/lib/form-types";
import { FieldInput } from "./field-input";

afterEach(cleanup);

const OPTIONS = ["Read", "Speak", "Write"];

function definition(type: FieldType): FieldDef {
  return { key: "f", label: "Field", type, required: false, section: "s", options: OPTIONS };
}

// What happens after the server answers: the form is shown again with the submitted values as the new defaults, and React
// then resets the form. Every control must come back showing what the person had entered.
function afterServerResponse(type: FieldType, initialBefore: string, initialAfter: string) {
  const field = definition(type);
  const ui = (initial: string) => (
    <form>
      <FieldInput field={field} initial={initial} hidden={false} />
    </form>
  );
  const view = render(ui(initialBefore));
  const form = view.container.querySelector("form") as HTMLFormElement;
  view.rerender(ui(initialAfter));
  form.reset();
  return form;
}

describe("FieldInput after the server responds", () => {
  test("a dropdown shows the value that was submitted", () => {
    const form = afterServerResponse("select", "", "Speak");
    expect((form.querySelector("select") as HTMLSelectElement).value).toBe("Speak");
  });

  test("a dropdown can be restored more than once and to a different value", () => {
    const field = definition("select");
    const ui = (initial: string) => (
      <form>
        <FieldInput field={field} initial={initial} hidden={false} />
      </form>
    );
    const view = render(ui(""));
    const form = view.container.querySelector("form") as HTMLFormElement;
    view.rerender(ui("Read"));
    form.reset();
    expect((form.querySelector("select") as HTMLSelectElement).value).toBe("Read");
    view.rerender(ui("Write"));
    form.reset();
    expect((form.querySelector("select") as HTMLSelectElement).value).toBe("Write");
  });

  test("a dropdown left blank stays blank", () => {
    const form = afterServerResponse("select", "", "");
    expect((form.querySelector("select") as HTMLSelectElement).value).toBe("");
  });

  test("a text box shows the value that was submitted", () => {
    const form = afterServerResponse("text", "", "Terry");
    expect((form.querySelector("input") as HTMLInputElement).value).toBe("Terry");
  });

  test("a date shows the value that was submitted", () => {
    const form = afterServerResponse("date", "", "1999-03-14");
    expect((form.querySelector("input") as HTMLInputElement).value).toBe("1999-03-14");
  });

  test("a notes box shows the value that was submitted", () => {
    const form = afterServerResponse("textarea", "", "Some notes");
    expect((form.querySelector("textarea") as HTMLTextAreaElement).value).toBe("Some notes");
  });

  test("a Yes/No answer is restored", () => {
    const form = afterServerResponse("yesno", "", "N");
    const checked = [...form.querySelectorAll<HTMLInputElement>("input[type=radio]")].filter((r) => r.checked);
    expect(checked.map((r) => r.value)).toEqual(["N"]);
  });

  test("a single choice is restored", () => {
    const form = afterServerResponse("radio", "", "Speak");
    const checked = [...form.querySelectorAll<HTMLInputElement>("input[type=radio]")].filter((r) => r.checked);
    expect(checked.map((r) => r.value)).toEqual(["Speak"]);
  });

  test("ticked boxes in a multiple choice are restored", () => {
    const form = afterServerResponse("multi", "", "Read,Write");
    const checked = [...form.querySelectorAll<HTMLInputElement>("input[type=checkbox]")].filter((c) => c.checked);
    expect(checked.map((c) => c.value)).toEqual(["Read", "Write"]);
  });

  test("a ticked agreement is restored", () => {
    const form = afterServerResponse("ack", "", "Y");
    expect((form.querySelector("input[type=checkbox]") as HTMLInputElement).checked).toBe(true);
  });
});
