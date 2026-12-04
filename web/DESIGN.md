# OathVault Web Cockpit Design System

## Visual Direction
- Archival financial clearing ledger aesthetic: crisp borders, hairline rules, tabular numerals, warm paper light theme and obsidian slate dark theme.
- No neon gradients, no blur blobs, no synthetic stats, no em dashes in UI copy.

## Color Tokens (WCAG AA Verified >= 4.5:1)

### Light Theme (`[data-theme="light"]`)
- `--bg-canvas`: `#F7F5F0`
- `--bg-surface`: `#FFFFFF`
- `--bg-subtle`: `#EFECE4`
- `--border-subtle`: `#DDD7CA`
- `--border-strong`: `#B8B09E`
- `--text-primary`: `#161614` (contrast on `#FFFFFF`: 18.1:1, on `#F7F5F0`: 16.5:1)
- `--text-secondary`: `#4B4A44` (contrast on `#FFFFFF`: 8.7:1, on `#F7F5F0`: 7.9:1)
- `--text-muted`: `#615F58` (contrast on `#FFFFFF`: 6.4:1, on `#F7F5F0`: 5.8:1)
- `--accent`: `#14532D` (contrast with `#FFFFFF` text: 9.2:1)
- `--accent-soft`: `#E7F4EC` (`#14532D` text on `#E7F4EC`: 8.1:1)
- `--status-active-bg`: `#E8F0FE`, `--status-active-fg`: `#1E40AF` (7.5:1)
- `--status-disputed-bg`: `#FEF3C7`, `--status-disputed-fg`: `#92400E` (6.4:1)
- `--status-settled-bg`: `#E7F4EC`, `--status-settled-fg`: `#14532D` (8.1:1)
- `--status-refunded-bg`: `#E2E8F0`, `--status-refunded-fg`: `#334155` (8.5:1)

### Dark Theme (`[data-theme="dark"]`)
- `--bg-canvas`: `#0E1115`
- `--bg-surface`: `#161B22`
- `--bg-subtle`: `#1E252F`
- `--border-subtle`: `#2B3442`
- `--border-strong`: `#435064`
- `--text-primary`: `#F3F4F6` (contrast on `#161B22`: 16.0:1, on `#0E1115`: 17.5:1)
- `--text-secondary`: `#B8C1CE` (contrast on `#161B22`: 9.8:1)
- `--text-muted`: `#94A0B2` (contrast on `#161B22`: 6.6:1)
- `--accent`: `#4ADE80` (contrast with `#0B1A10` text: 11.7:1)
- `--accent-soft`: `#122B1D` (`#86EFAC` text on `#122B1D`: 10.6:1)
- `--status-active-bg`: `#13233E`, `--status-active-fg`: `#93C5FD` (8.9:1)
- `--status-disputed-bg`: `#342309`, `--status-disputed-fg`: `#FCD34D` (9.6:1)
- `--status-settled-bg`: `#122B1D`, `--status-settled-fg`: `#86EFAC` (10.6:1)
- `--status-refunded-bg`: `#1F2937`, `--status-refunded-fg`: `#CBD5E1` (9.5:1)

## Typography
- Display / Headings: `Space Grotesk`, system-ui, sans-serif
- Body / UI: `Inter`, system-ui, sans-serif
- Mono / Hashes / Amounts: `JetBrains Mono`, ui-monospace, monospace with `font-variant-numeric: tabular-nums`

## Responsive Breakpoints
- Desktop (`>= 1024px`): Two-column split (ledger list left + sticky contract dossier right) and 4-column solvency KPI strip.
- Tablet (`640px..1023px`): Single-column stacked workspace with 2-column KPI strip.
- Mobile (`< 640px`): Single-column stack, 44px minimum button targets, scroll-safe tables.
