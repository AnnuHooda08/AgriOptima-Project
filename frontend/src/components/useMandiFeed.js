import { useEffect, useState } from "react";
import { request } from "../api";
import { readField } from "../farmStorage";

export default function useMandiFeed(enabled) {
  const [state, setState] = useState(() => readField().state);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    request("/market-live?" + new URLSearchParams({ state }))
      .then(rows => {
        if (!Array.isArray(rows)) throw new Error("Invalid price feed");
        if (active) setResult({ state, attempt, rows });
      })
      .catch(() => { if (active) setResult({ state, attempt, error: true }); });
    return () => { active = false; };
  }, [enabled, state, attempt]);

  const current = result?.state === state && result.attempt === attempt ? result : null;
  return { state, setState, current, refresh: () => setAttempt(value => value + 1) };
}
