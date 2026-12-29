import { render, screen } from "@testing-library/react";
import { act } from "react";
import { describe, expect, it } from "vitest";

import { PhoneField } from "@/features/customers/components/phone-field";
import { setLocale } from "@/shared/i18n/store";

const noop = () => undefined;

describe("PhoneField", () => {
  it("defaults an empty field to the United States", () => {
    render(<PhoneField id="phone" value="" onBlur={noop} onChange={noop} />);

    expect(screen.getByLabelText("Country")).toHaveValue("US");
  });

  it("defaults an empty field to Brazil", () => {
    act(() => {
      setLocale("pt-BR");
    });
    render(<PhoneField id="phone" value="" onBlur={noop} onChange={noop} />);

    expect(screen.getByLabelText("País")).toHaveValue("BR");
  });
});
