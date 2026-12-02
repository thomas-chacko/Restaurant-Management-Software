"use client";

import { useEffect } from "react";
import { useAuthStore } from "@/store";

export function SessionRestorer() {
  const restoreSession = useAuthStore((s) => s.restoreSession);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  return null;
}
