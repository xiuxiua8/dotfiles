import { AssistantMessageComponent, type ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Markdown, type MarkdownTheme } from "@earendil-works/pi-tui";
import zentui from "./npm/node_modules/pi-zentui/extensions/zentui/index.ts";

// Persist the local finish time, not the time at which a session is replayed.
export function stampSummary(data: unknown, end = new Date()): unknown {
  if (!data || typeof data !== "object" || !("format" in data)) return data;
  const { format } = data;
  if (typeof format !== "string" || !format.includes("$end_time")) return data;
  const pad = (n: number) => String(n).padStart(2, "0");
  const date = `${pad(end.getMonth() + 1)}-${pad(end.getDate())}`;
  const time = [end.getHours(), end.getMinutes(), end.getSeconds()].map(pad).join(":");
  return { ...data, format: format.replace(/\$end_time\b/g, `${date} ${time}`) };
}

export default function zilongUI(pi: ExtensionAPI) {
  // Register upstream first. Only ZenTUI sees this appendEntry adapter.
  const api: ExtensionAPI = Object.create(pi);
  api.appendEntry = (type, data) => {
    pi.appendEntry(type, type === "zentui-turn-summary" ? stampSummary(data) : data);
  };
  const result = zentui(api);
  installReplyStyle(pi);
  return result;
}

const orange = { kind: "rgb", r: 253, g: 151, b: 31 } as const;

// Pi exposes a Markdown source transform, but no style hook for strong tokens.
// Scope the style to reply blocks after parsing, without editing message text.
type ReplyBlock = {
  theme: MarkdownTheme;
  renderToken(token: { type: string }, ...args: unknown[]): string[];
};

function installReplyStyle(pi: ExtensionAPI) {
  const proto = AssistantMessageComponent.prototype;
  const markdownProto = Markdown.prototype as unknown as ReplyBlock;
  let restore: (() => void) | undefined;

  pi.on("session_start", (_, ctx) => {
    if (ctx.mode !== "tui" || restore) return;
    const original = proto.updateContent;
    const render = markdownProto.renderToken;
    if (typeof render !== "function") return;

    // Old messages can be redrawn after shutdown. Never install session callbacks on them.
    let getTheme: (() => typeof ctx.ui.theme) | undefined = () => ctx.ui.theme;
    const replies = new WeakSet<ReplyBlock>();
    const themes = new WeakMap<MarkdownTheme, MarkdownTheme>();
    const renderToken: ReplyBlock["renderToken"] = function (this: ReplyBlock, token, ...rest) {
      const base = this.theme;
      if (!replies.has(this) || token.type === "heading" || !base?.bold) {
        return render.call(this, token, ...rest);
      }
      const theme = getTheme?.();
      if (theme?.name !== "monokai-refined") return render.call(this, token, ...rest);
      let enhanced = themes.get(base);
      if (!enhanced) {
        enhanced = { ...base, bold: (text: string) => theme.style(base.bold(text), { fg: orange }) };
        themes.set(base, enhanced);
      }
      this.theme = enhanced;
      try {
        return render.call(this, token, ...rest);
      } finally {
        this.theme = base;
      }
    };
    const update: typeof original = function (this: AssistantMessageComponent, ...args) {
      original.apply(this, args);
      // Private Pi internals: fall back to native rendering if the layout changes.
      const { markdownSlots } = this as unknown as {
        markdownSlots?: { kind: string; markdown: ReplyBlock }[];
      };
      if (!Array.isArray(markdownSlots)) return;
      for (const { kind, markdown } of markdownSlots) {
        if (kind === "text" && markdown) replies.add(markdown);
      }
    };
    markdownProto.renderToken = renderToken;
    proto.updateContent = update;
    restore = () => {
      // Another extension may still have a reference to our wrapper.
      getTheme = undefined;
      if (markdownProto.renderToken === renderToken) markdownProto.renderToken = render;
      if (proto.updateContent === update) proto.updateContent = original;
    };
  });

  pi.on("session_shutdown", () => {
    restore?.();
    restore = undefined;
  });
}
