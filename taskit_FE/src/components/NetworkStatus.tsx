"use client";

import { useEffect, useState } from "react";
import { WifiOffIcon } from "lucide-react";
import { toast } from "sonner";

/**
 * Tells people when their connection drops, so a failed save is understood as "I'm offline"
 * and not "the app is broken". Shows a banner while offline and a toast when back online.
 */
export function NetworkStatus() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    setOffline(!navigator.onLine);
    const goOffline = () => setOffline(true);
    const goOnline = () => {
      setOffline(false);
      toast.success("You're back online");
    };
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
    };
  }, []);

  if (!offline) return null;
  return (
    <div
      role="status"
      className="fixed top-0 right-0 left-0 z-[100] flex items-center justify-center gap-2 bg-warning px-4 py-2 text-sm font-medium text-black shadow-lift"
    >
      <WifiOffIcon className="size-4" />
      You&apos;re offline. Changes won&apos;t be saved until you reconnect.
    </div>
  );
}
