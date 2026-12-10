import { cloneElement, createContext, type ReactElement, type ReactNode, useContext } from "react";
import { useTranslation } from "react-i18next";

import { Label } from "@/components/ui/label";
import { translateError } from "@/shared/i18n/error-key";

type FieldContextValue = { invalid: boolean; errorId: string };

const FieldContext = createContext<FieldContextValue | null>(null);

type FieldProps = {
  label: string;
  htmlFor: string;
  error?: string | false;
  children: ReactNode;
};

export function Field({ label, htmlFor, error, children }: FieldProps) {
  const { t } = useTranslation("errors");
  const errorId = `${htmlFor}-error`;
  const invalid = Boolean(error);
  const errorText = error ? translateError(t, error) : undefined;

  return (
    <div data-slot="field" className="flex flex-col gap-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      <FieldContext.Provider value={{ invalid, errorId }}>{children}</FieldContext.Provider>
      {errorText && (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {errorText}
        </p>
      )}
    </div>
  );
}

export function FieldControl({
  children,
}: {
  children: ReactElement<{ "aria-invalid"?: boolean; "aria-describedby"?: string }>;
}) {
  const field = useContext(FieldContext);

  if (!field) {
    return children;
  }

  return cloneElement(children, {
    "aria-invalid": field.invalid,
    "aria-describedby": field.invalid ? field.errorId : undefined,
  });
}
