"use client";

import { createContext, useContext, type ReactNode } from "react";

// What the signed-in user may see. This only hides menu items; the server enforces it in src/proxy.ts.
const AccessContext = createContext({ canEnterData: true });

export function AccessProvider({ canEnterData, children }: { canEnterData: boolean; children: ReactNode }) {
  return <AccessContext.Provider value={{ canEnterData }}>{children}</AccessContext.Provider>;
}

export function useAccess() {
  return useContext(AccessContext);
}
