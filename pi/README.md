# Pi profiles

Snapshot of Pi 1.10.0. Use a fresh account with Node 24, npm, Python 3 and `~/.local/bin` on PATH:

```sh
npm install -g --prefix "$HOME/.local" @earendil-works/pi-coding-agent@1.10.0
python3 pi/install.py lab  # or mac
```

Copies files, not symlinks. Refuses an existing `~/.pi/agent` and leaves existing `~/AGENTS.md` alone. Direct npm plugin versions are in `plugins.json`. For updates, compare and merge select files manually. Do not copy the live agent directory back into Git.

`codexapi` uses OpenAI Responses at `http://127.0.0.1:52251/v1`. On lab this requires a live SSH reverse tunnel to the Mac. Keep credentials outside Git: in private `~/.pi/agent/auth.json` (0600, directory 0700), set `codexapi` to an object with `type` set to `api_key` and `key` set to the Cockpit credential. Verify `pi --list-models codexapi` and `pi --no-session --no-tools -p 'Reply OK'`.

Both profiles include personal instructions, themes, custom ZenTUI entry, quota, ask-user, auto-review and guard preferences. Bundled skills: skJack/kelip-paper-reading and skJack/research-workflow with local customizations, pdf and skill-creator (see individual licenses; whitespace normalized in two skill-creator scripts). Skill-specific runtimes and Python dependencies are separate.

Mac adds Computer Use, MCP settings and unicorn-arena sources (compile the Swift helpers separately). Restore app-managed extensions via Herdr, AgentKeyLight, Peeko and Terminal Pets. Restore external skills axi, chrome-devtools-axi, lavish, lavish-design and no-mistakes from their original installations under `~/.agents/skills` and link them into `~/.pi/agent/skills`. These third-party integrations, binaries, trust state, credentials, caches and sessions are not vendored.
