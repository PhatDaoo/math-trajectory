# Design System Master: Hàm Số Pháo Kích (`math-trajectory`)

## Visual Direction
Tactile **Chalkboard & Graph-Paper Blueprint** mathematical workspace inspired by classroom blackboards and engineering graph notebooks. High legibility, crisp coordinate geometry, zero decorative clutter, and WCAG AA (>= 4.5:1) contrast across both themes.

## Dual Theme Tokens

### 1. Chalkboard (`[data-theme="chalkboard"]` — Default)
- `--bg-chrome`: `#0D1915` (outer shell & docks)
- `--bg-surface`: `#13231D` (cards, modals, input wells)
- `--bg-elevated`: `#1A3028` (buttons, keypad keys, hover surfaces)
- `--bg-canvas`: `#14241E` (main Oxy coordinate board)
- `--border-subtle`: `#264237`
- `--border-strong`: `#355C4D`
- `--text-primary`: `#F1F5F2` (contrast > 13:1 on canvas)
- `--text-secondary`: `#A6BEB3` (contrast > 7.5:1)
- `--text-muted`: `#759486`
- `--accent-primary`: `#FACC15` (warm chalk yellow — preview curve, CTA focus)
- `--accent-on-primary`: `#0D1915`
- `--accent-cyan`: `#38BDF8` (live fired beam & launcher)
- `--accent-success`: `#34D399` (hit confirmation, valid `f(0)`)
- `--accent-danger`: `#F87171` (targets, errors, wall hit)
- `--accent-armor`: `#C084FC` (armored HP=2 target)

### 2. Graph Paper (`[data-theme="paper"]`)
- `--bg-chrome`: `#E7E3D7`
- `--bg-surface`: `#F4F1E8`
- `--bg-elevated`: `#FFFFFF`
- `--bg-canvas`: `#F9F7F1`
- `--border-subtle`: `#D4CFC0`
- `--border-strong`: `#B8B19E`
- `--text-primary`: `#16202A` (contrast > 14:1)
- `--text-secondary`: `#475569` (contrast > 6.5:1)
- `--text-muted`: `#64748B`
- `--accent-primary`: `#1D4ED8` (technical ink blue)
- `--accent-on-primary`: `#FFFFFF`
- `--accent-cyan`: `#EA580C` (fired orange trajectory)
- `--accent-success`: `#059669`
- `--accent-danger`: `#DC2626`
- `--accent-armor`: `#7C3AED`

## Typography
- **UI & Headings:** `'IBM Plex Sans', system-ui, sans-serif`
- **Coordinates, Formulas & Keypad:** `'JetBrains Mono', ui-monospace, monospace`
- **Math Typesetting:** `KaTeX` (live rendered LaTeX preview)

## UI/UX Pro Max Guardrails
1. **No emoji as icons** — all UI icons use `lucide-react` SVGs.
2. **Minimum touch targets** — interactive keypad and toolbar buttons >= 40px–44px height with clear hover and `focus-visible:ring-2` focus rings.
3. **Accessible controls** — native `<button>` with `aria-label` on icon-only controls, `aria-pressed` on toggles, keyboard navigation (`Enter` to fire, `↑/↓` history, `Esc` closes modals).
4. **Reduced motion** — respects `prefers-reduced-motion: reduce` for transitions and canvas particles.
