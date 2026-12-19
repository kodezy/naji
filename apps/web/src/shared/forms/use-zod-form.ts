import { useEffect, useRef } from "react";
import { type FieldErrors, type FieldPath, type FieldValues, type UseFormProps, useForm } from "react-hook-form";

import { useLocale } from "@/shared/i18n/store";

function serverErrors(errors: FieldErrors): Array<[string, { type: "server"; message: string }]> {
  const collected: Array<[string, { type: "server"; message: string }]> = [];

  for (const [name, error] of Object.entries(errors)) {
    if (
      error &&
      typeof error === "object" &&
      "type" in error &&
      error.type === "server" &&
      typeof error.message === "string"
    ) {
      collected.push([name, { type: "server", message: error.message }]);
    }
  }

  return collected;
}

export function useZodForm<
  TFieldValues extends FieldValues = FieldValues,
  TContext = unknown,
  TTransformedValues extends FieldValues | undefined = TFieldValues,
>(props: UseFormProps<TFieldValues, TContext, TTransformedValues>) {
  const locale = useLocale();
  const form = useForm<TFieldValues, TContext, TTransformedValues>({
    mode: "onSubmit",
    reValidateMode: "onChange",
    ...props,
  });
  const submitted = form.formState.isSubmitted;
  const errors = form.formState.errors;
  const latest = useRef({ submitted, errors, trigger: form.trigger, setError: form.setError, locale });

  latest.current = { submitted, errors, trigger: form.trigger, setError: form.setError, locale };

  useEffect(() => {
    const current = latest.current;

    if (!current.submitted || current.locale !== locale) {
      return;
    }

    const preserved = serverErrors(current.errors);

    void current.trigger().then(() => {
      for (const [name, error] of preserved) {
        current.setError(name as FieldPath<TFieldValues>, error);
      }
    });
  }, [locale]);

  return form;
}
