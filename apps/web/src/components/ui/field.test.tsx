import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { Field, FieldControl } from "@/components/ui/field";
import { useZodForm } from "@/shared/forms/use-zod-form";
import { zodResolver } from "@/shared/forms/zod-resolver";
import { setLocale } from "@/shared/i18n/store";

const requiredSchema = z.object({ name: z.string().min(1) });
const amountSchema = z.object({
  total: z.string().refine((value) => Number(value) > 0, {
    message: "Enter an amount above zero, like 1,234.56",
    params: { i18n: "enterAmountAboveZero" },
  }),
});

function RequiredNameForm() {
  const form = useZodForm({
    resolver: zodResolver(requiredSchema),
    defaultValues: { name: "" },
  });

  return (
    <form onSubmit={form.handleSubmit(() => undefined)}>
      <Field label="Name" htmlFor="name" error={form.formState.errors.name?.message}>
        <FieldControl>
          <input id="name" {...form.register("name")} />
        </FieldControl>
      </Field>
      <button type="submit">Save</button>
    </form>
  );
}

function AmountForm() {
  const form = useZodForm({
    resolver: zodResolver(amountSchema),
    defaultValues: { total: "0" },
  });

  return (
    <form onSubmit={form.handleSubmit(() => undefined)}>
      <Field label="Total" htmlFor="total" error={form.formState.errors.total?.message}>
        <FieldControl>
          <input id="total" {...form.register("total")} />
        </FieldControl>
      </Field>
      <button type="submit">Save</button>
    </form>
  );
}

describe("Field validation messages", () => {
  it("shows a Zod built-in message in the active language and follows a switch without a submit", async () => {
    render(<RequiredNameForm />);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    const english = (await screen.findByRole("alert")).textContent ?? "";

    expect(english.length).toBeGreaterThan(0);

    act(() => {
      setLocale("pt-BR");
    });

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).not.toBe(english);
    });
  });

  it("shows a schema custom message in the active language and follows a switch without a submit", async () => {
    render(<AmountForm />);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Enter an amount above zero, like 1,234.56");

    act(() => {
      setLocale("pt-BR");
    });

    expect(await screen.findByText("Informe um valor maior que zero, como 1.234,56")).toBeInTheDocument();
  });
});
