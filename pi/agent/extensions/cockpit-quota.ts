import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

const KEY = "cockpit-tools:pool-quota";
const INTERVAL = 60_000;

export function quotaLabel(value: unknown): string {
  const q = value as Record<string, unknown> | null;
  if (!q || q.version !== 1 || q.scope !== "api_key_account_pool") {
    throw new Error("Unsupported quota response");
  }
  const percent = (v: unknown) => {
    if (v == null) return "?";
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0) {
      throw new Error("Invalid quota percentage");
    }
    return `${v}%`;
  };
  return `5h ${percent(q.fiveHourRemainingPercent)} · Week ${percent(q.weeklyRemainingPercent)}${q.stale === true ? " (stale)" : ""}`;
}

export default function cockpitQuota(pi: ExtensionAPI) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let request: AbortController | undefined;
  let generation = 0;
  let last = "";

  const publish = (text: string | undefined) => {
    const probe = { supported: false, active: false, key: KEY };
    pi.events.emit("zentui:variable-capability", probe);
    if (probe.active || text === undefined) {
      pi.events.emit("zentui:variable", { key: KEY, text });
    }
    return probe.active;
  };

  const stop = () => {
    generation++;
    clearTimeout(timer);
    request?.abort();
    request = undefined;
    last = "";
    publish(undefined);
  };

  const start = (ctx: ExtensionContext) => {
    stop();
    if (ctx.mode !== "tui" || ctx.model?.provider !== "codexapi") return;
    const current = generation;
    const refresh = async () => {
      if (current !== generation) return;
      // Editor ownership can be established after session_start. Retry without
      // making an HTTP request until Zentui reports a live consumer.
      if (!publish(last || "5h ? · Week ?")) {
        timer = setTimeout(() => void refresh(), 1_000);
        timer.unref();
        return;
      }
      const controller = new AbortController();
      request = controller;
      const timeout = setTimeout(() => controller.abort(), 10_000);
      try {
        const resolved = await ctx.modelRegistry.getProviderAuth("codexapi");
        if (current !== generation || controller.signal.aborted) return;
        const provider = ctx.modelRegistry.getProvider("codexapi");
        const base = resolved?.auth.baseUrl || ctx.model?.baseUrl || provider?.baseUrl;
        if (!base || !resolved?.auth.apiKey) throw new Error("No provider connection");
        const url = new URL(base);
        // Only the existing local Cockpit gateway receives this credential.
        if (url.protocol !== "http:" || !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
          throw new Error("Not a local Cockpit gateway");
        }
        url.pathname = `${url.pathname.replace(/\/$/, "")}/cockpit/quota`;
        url.search = "";
        url.hash = "";
        const response = await fetch(url, {
          headers: { Authorization: `Bearer ${resolved.auth.apiKey}` },
          redirect: "error",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Quota unavailable");
        const label = quotaLabel(await response.json());
        if (current !== generation) return;
        last = label;
        publish(last);
      } catch {
        if (current !== generation) return;
        if (last) last = `${last.replace(/ \(stale\)$/, "")} (stale)`;
        publish(last || "5h ? · Week ?");
      } finally {
        clearTimeout(timeout);
        if (current === generation) {
          request = undefined;
          timer = setTimeout(() => void refresh(), INTERVAL);
          timer.unref();
        }
      }
    };
    // Do not block startup; give the editor its first render before probing.
    timer = setTimeout(() => void refresh(), 250);
    timer.unref();
  };

  pi.on("session_start", (_event, ctx) => start(ctx));
  pi.on("model_select", (_event, ctx) => start(ctx));
  pi.on("session_shutdown", stop);
}
