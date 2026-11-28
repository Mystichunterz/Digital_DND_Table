import { useEffect, useState } from "react";

// A toast that carries a roll result stays up longer than a bare
// "copied" confirmation — there are numbers to read.
const PLAIN_TIMEOUT_MS = 2200;
const RESULT_TIMEOUT_MS = 6500;

export const useRollToast = () => {
  const [rollToast, setRollToast] = useState(null);
  const toastId = rollToast?.id ?? null;
  const hasResult = Boolean(rollToast?.entry);

  useEffect(() => {
    if (toastId === null) {
      return undefined;
    }

    const timeoutId = setTimeout(
      () => setRollToast(null),
      hasResult ? RESULT_TIMEOUT_MS : PLAIN_TIMEOUT_MS,
    );

    return () => clearTimeout(timeoutId);
  }, [toastId, hasResult]);

  return { rollToast, setRollToast };
};
