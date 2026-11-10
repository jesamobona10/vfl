"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { EmptyState, LoadingState } from "@/components/shared/skeleton";

export default function Notifications() {
  type NotificationItem = {
    id: number;
    type: string;
    payload: Record<string, unknown> | null;
    title?: string | null;
    body?: string | null;
    is_read: boolean;
    created_at: string;
  };

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const fetchItems = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/notifications", { signal: controller.signal });
      const body = (await res.json()) as { notifications?: NotificationItem[]; error?: string };
      if (!res.ok) throw new Error(body.error || "Unable to load notifications.");
      setItems(Array.isArray(body.notifications) ? body.notifications : []);
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
      setError(e instanceof Error ? e.message : "Unable to load notifications.");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchItems();
    let interval: ReturnType<typeof setInterval> | null = null;
    const startPolling = () => {
      if (interval || document.hidden) return;
      interval = setInterval(() => void fetchItems(), 60_000);
    };
    const stopPolling = () => {
      if (!interval) return;
      clearInterval(interval);
      interval = null;
    };
    const handleVisibility = () => {
      if (document.hidden) {
        stopPolling();
      } else {
        void fetchItems();
        startPolling();
      }
    };
    startPolling();
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      stopPolling();
      document.removeEventListener("visibilitychange", handleVisibility);
      abortRef.current?.abort();
    };
  }, [fetchItems]);

  const markRead = async (ids: number[]) => {
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      if (res.ok) {
        setItems((current) => current.map((item) => ids.includes(item.id) ? { ...item, is_read: true } : item));
      } else {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setError(body.error || "Unable to mark notifications as read.");
      }
    } catch {
      setError("Unable to mark notifications as read.");
    }
  };

  const unreadCount = items.filter((i) => !i.is_read).length;

  return (
    <div className="relative">
      <button
        className="btn-icon relative"
        onClick={() => {
          setOpen(!open);
          if (!open) setTimeout(fetchItems, 0);
        }}
        title="Notifications"
        aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-danger text-white text-xs rounded-full px-1">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed left-3 right-3 top-16 z-50 sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80 floating-panel rounded-xl">
          <div className="p-3">
            <div className="flex items-center justify-between mb-2">
              <strong>Notifications</strong>
              <button
                className="text-sm text-muted"
                onClick={() => markRead(items.filter((i) => !i.is_read).map((i) => i.id))}
              >
                Mark all read
              </button>
            </div>
            {loading && <LoadingState label="Loading notifications" />}
            {error && <p className="text-sm text-danger" role="alert">{error}</p>}
            {!loading && items.length === 0 && <EmptyState title="No notifications" />}
            <ul className="space-y-2 max-h-64 overflow-auto">
              {items.map((n) => (
                <li key={n.id} className={`p-2 rounded ${n.is_read ? "" : "bg-accent/10"}`}>
                  <div className="text-sm">
                    {n.title || n.body || (
                      n.type === "player_transfer_in"
                        ? <>Player <strong>{String(n.payload?.player_name || "A player")}</strong> joined your team.</>
                        : n.type === "player_transfer_out"
                          ? <>Player <strong>{String(n.payload?.player_name || "A player")}</strong> left your team.</>
                          : "New activity in your organization."
                    )}
                  </div>
                  <div className="text-xs text-muted mt-1 flex items-center justify-between">
                    <span>{new Date(n.created_at).toLocaleString()}</span>
                    {!n.is_read && (
                      <button className="text-xs text-brand" onClick={() => markRead([n.id])}>
                        Mark read
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
