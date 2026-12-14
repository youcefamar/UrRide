import { useAuth, useClerk } from "@clerk/expo";
import { useRef, useState } from "react";

export function useAuthAction() {
  const { isLoaded, isSignedIn } = useAuth();
  const clerk = useClerk();
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    // A second tap can arrive before React renders the disabled button.
    if (!isLoaded || isSignedIn || clerk.session || pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await action();
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return { busy: busy || !isLoaded || !!isSignedIn, run };
}
