import { useEffect, useRef } from "react";

export function useFocusAfterFailure(isSubmitting: boolean, focus: () => void) {
  const pending = useRef(false);

  useEffect(() => {
    if (!isSubmitting && pending.current) {
      pending.current = false;
      focus();
    }
  }, [isSubmitting, focus]);

  return () => {
    pending.current = true;
  };
}
