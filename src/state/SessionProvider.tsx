/**
 * The session provider. It owns the reducer state, restores an opt-in saved
 * session just after the first render, and persists on every change while
 * saving is enabled. The first render never reads storage, so it matches the
 * prerendered HTML. It lives apart from session.tsx so that module exports no
 * components.
 */
import { useEffect, useMemo, useReducer, useState, type ReactNode } from "react";
import { SessionContext, initialState, restoreSession, sessionReducer, type SessionState } from "./session";

const SESSION_STORAGE_KEY = "harvestattack-session-v1";

function loadSavedState(): SessionState | null {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    return raw ? restoreSession(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function persistState(state: SessionState): void {
  try {
    if (state.saveOnThisDevice) {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(state));
    } else {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // Storage denial must not block the session. Saving stays unavailable.
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(sessionReducer, initialState);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const saved = loadSavedState();
    if (saved) dispatch({ type: "hydrate", state: saved });
    setReady(true);
  }, []);

  // Wait for the load above, or the empty first state would erase the saved copy.
  useEffect(() => {
    if (ready) persistState(state);
  }, [ready, state]);

  const value = useMemo(() => ({ ready, state, dispatch }), [ready, state]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
