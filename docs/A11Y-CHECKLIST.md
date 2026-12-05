# Accessibility checklist (WCAG 2.2 AA), shared by Studio, CCIS and EMR

Prototype. Synthetic data only. Not for clinical use. Plan row U3.8a.
Filling this in is a manual job in a real browser. Passing the automated checks is **not** a claim of conformance.

## How to use it
Copy the table for each app, open the app, load the sample data, and write Pass, Fail or N/A with one line of what you saw. Each Fail becomes a fix row.

| # | Check (WCAG criterion) | How | Studio | CCIS | EMR |
|---|---|---|---|---|---|
| 1 | Keyboard only: every action works without a mouse (2.1.1) | Tab, Shift+Tab, Enter, Space, Escape | | | |
| 2 | No keyboard trap, including tours and "?" boxes (2.1.2) | Open each, then leave with the keyboard | | | |
| 3 | Focus order follows the reading order (2.4.3) | Tab through each screen | | | |
| 4 | Focus is always visible and not hidden behind the tour panel (2.4.7, 2.4.11) | Tab with a tour open | | | |
| 5 | Every field has a label that is read aloud (1.3.1, 4.1.2) | Screen reader (NVDA or VoiceOver) | | | |
| 6 | Results and errors are announced (4.1.3) | Run, import and fail something | | | |
| 7 | 200% zoom: nothing is lost or overlaps (1.4.4) | Browser zoom 200% | | | |
| 8 | 320 px wide: no sideways page scroll; tables scroll in their box (1.4.10) | Narrow the window | | | |
| 9 | Text contrast 4.5:1, controls and focus 3:1, light and dark (1.4.3, 1.4.11) | Contrast tool | | | |
| 10 | No information by colour alone (1.4.1) | View in greyscale | | | |
| 11 | Targets are at least 24 by 24 px (2.5.8) | Check small buttons such as "?" | | | |
| 12 | Headings describe the sections (2.4.6) | Screen reader heading list | | | |

## What the automated checks cover
- **Studio** (`test/a11y.test.js`, jsdom): language, title, zoom not blocked, banner, names on controls, no positive tabindex, no click-only boxes, no repeated id, one h1, focus ring present, badges carry words. Colour contrast of the shared tokens is in `test/design-tokens.test.js`.
- **CCIS**: row U3.8b. **EMR**: row U3.8c.
- **Not covered by any automated check here:** real focus order, zoom and reflow, screen reader output. axe-core in real Chrome waits for decision D-U5.
