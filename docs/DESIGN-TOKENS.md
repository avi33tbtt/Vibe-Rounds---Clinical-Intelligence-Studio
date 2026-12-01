# Shared design tokens (U3.1)

Prototype. Synthetic data only. Not for clinical use.

`design/tokens.css` is the **master** stylesheet for all Vibe Rounds pages. It holds the colours, type scale, spacing and the shared parts (banner, buttons, form fields, cards, badges, refusal box, tables, focus ring). The Studio build puts it first in the one inline `<style>`, then `src/studio-app.css` (Studio-only additions), and writes the SHA-256 of the whole style into the page's CSP. CCIS and the EMR take byte copies (rows U3.1b and U3.1c); never edit a copy.

## Rules
- System fonts only. No `@import`, no `url()`, no external file, no script (strict CSP, plan section 2).
- Colour is never the only signal: a badge always holds a word. Status icons and words come in U3.5.
- Light and dark modes both defined; `test/design-tokens.test.js` checks every text and control colour pair against WCAG 2.2 AA (4.5:1 text, 3:1 borders, focus ring and badge outlines) in both modes.
- One focus ring (`:focus-visible`, 3 px) for every control.
- A plain `button` is the main action; add `class="btn-secondary"` for a quieter one, `btn-small` for a compact one.

## Names
| Group | Tokens |
|---|---|
| Surfaces | `--vr-bg`, `--vr-surface`, `--vr-side`, `--vr-hover`, `--vr-chip` |
| Text | `--vr-fg`, `--vr-muted` |
| Lines | `--vr-border` (decorative), `--vr-border-strong` (fields, buttons, 3:1) |
| Action | `--vr-accent`, `--vr-on-accent` |
| Status | `--vr-danger`, `--vr-warn`, `--vr-warn-text`, `--vr-ok`, `--vr-info` (+ `-bg`) |
| Focus | `--vr-focus` |
| Type and space | `--vr-font`, `--vr-mono`, `--vr-text-xs..xl`, `--vr-space-1..5`, `--vr-radius*` |

## Shared classes
`.banner`, `.muted`, `.sr-only`, `.card` (and every non-empty `main > section`), `.note`, `.empty`, `.refusal` / `.error`, `.badge` with `-ok`, `-warn`, `-bad`, `-info`, `.chip`, `.table-wrap`, `.btn`, `.btn-secondary`, `.btn-small`.

## How the EMR look was used
The palette, card, chip and table shapes follow the EMR page. Three deliberate differences: field and button borders use a stronger grey (the EMR's `#d8e0ec` is 1.3:1 on white, below the 3:1 for control edges); dark-mode buttons use dark text on the teal (`--vr-on-accent`) instead of white; warning text uses a darker amber than the EMR's `#d68910` (2.9:1 on white).

## How the EMR uses it (U3.1c)
The EMR takes only the **variable part** of the file (colours, type scale, spacing) into a generated block of its page style; its older short names (`--bg`, `--ac`, ...) point at the shared names. The shared component rules (global `button`, `table`, `label`, cards) are not pasted into the EMR, because its own rules and tests already cover those parts.

## Not done here
The page shell and step bar (U3.2); status icons (U3.5); screenshots (U3.10).
