"use client";

import { useState } from "react";

type ApiKeyListItem = {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
};

export function ApiKeyManager({
  initialKeys,
}: {
  initialKeys: ApiKeyListItem[];
}) {
  const [keys, setKeys] = useState(initialKeys);
  const [name, setName] = useState("");
  const [justCreated, setJustCreated] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);

    try {
      const res = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name || "Unnamed key" }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.message ?? "Failed to create key.");
        return;
      }

      setJustCreated(data.plaintext);
      setKeys((prev) => [
        {
          id: data.id,
          name: name || "Unnamed key",
          keyPrefix: data.keyPrefix,
          lastUsedAt: null,
          revokedAt: null,
          createdAt: data.createdAt,
        },
        ...prev,
      ]);
      setName("");
    } catch {
      setError("Couldn't reach AuditBuddy. Try again.");
    } finally {
      setCreating(false);
    }
  }

  async function handleRevoke(id: string) {
    const res = await fetch(`/api/keys/${id}`, { method: "DELETE" });
    if (res.ok) {
      setKeys((prev) =>
        prev.map((k) =>
          k.id === id ? { ...k, revokedAt: new Date().toISOString() } : k
        )
      );
    }
  }

  return (
    <div>
      {justCreated && (
        <div className="mb-6 rounded-md border border-verdict-caution/40 bg-ink-raised px-5 py-4">
          <p className="text-sm text-verdict-caution font-medium mb-2">
            Save this key now — it won&apos;t be shown again
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 font-mono text-xs text-foreground bg-ink px-3 py-2 rounded border border-ink-line overflow-x-auto">
              {justCreated}
            </code>
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(justCreated)}
              className="text-xs rounded border border-ink-line px-3 py-2 text-foreground hover:border-accent-dim transition-colors"
            >
              Copy
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleCreate} className="flex gap-3 mb-8 max-w-lg">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Key name (e.g. local dev)"
          className="flex-1 rounded-md border border-ink-line bg-ink-raised px-4 py-2.5 text-sm text-foreground placeholder:text-muted/60 focus:outline-none focus:border-accent-dim"
        />
        <button
          type="submit"
          disabled={creating}
          className="rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-[#04222a] hover:brightness-110 transition-all disabled:opacity-60"
        >
          {creating ? "Creating…" : "Generate key"}
        </button>
      </form>

      {error && <p className="text-sm text-verdict-danger mb-4">{error}</p>}

      <div className="space-y-2">
        {keys.length === 0 && (
          <p className="text-sm text-muted">No API keys yet.</p>
        )}
        {keys.map((key) => (
          <div
            key={key.id}
            className="flex items-center justify-between rounded-md border border-ink-line bg-ink-raised px-4 py-3"
          >
            <div>
              <p className="text-sm text-foreground">{key.name}</p>
              <p className="font-mono text-xs text-muted">
                {key.keyPrefix}… ·{" "}
                {key.revokedAt
                  ? "revoked"
                  : key.lastUsedAt
                  ? `last used ${new Date(key.lastUsedAt).toLocaleDateString()}`
                  : "never used"}
              </p>
            </div>
            {!key.revokedAt && (
              <button
                type="button"
                onClick={() => handleRevoke(key.id)}
                className="text-xs text-verdict-danger hover:underline"
              >
                Revoke
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
