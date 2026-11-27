# Dashboard design direction

The Dashboard should feel calm, precise, and responsive: an Apple-inspired interface for quickly identifying fresh readings and devices that need attention. Present data clearly before decoration. Use subtle depth and motion only to clarify hierarchy or feedback.

## Color roles

| Token | Hex | Use |
| --- | --- | --- |
| Primary | `#1B2A4A` | navigation, primary buttons, key headings |
| Accent | `#3DD6A6` | live indicators, selected points, small highlights |
| Surface | `#FFFFFF` | cards, tables, readable content surfaces |
| Muted | `#E6EDF5` | page background, secondary panels, hover states |
| Ink | `#101828` | body text and sensor values |

Use white text on Primary (14.22:1 contrast). Use Ink on Surface (17.75:1) and Muted (15.04:1). **Do not use white text on Accent** (1.85:1); Ink on Accent is 9.61:1. The palette needs separate semantic tokens for critical, warning, stale, and unavailable states. Every status must also have a text label and, where useful, an icon.

## Interaction and information hierarchy

Dialogs, confirmations, and message alerts use SweetAlert2 with Thai action labels and the Primary color for confirmation. Management forms render inside SweetAlert2 dialogs. Keep inline field feedback beside the relevant form control for context.

Date selection uses the installed shadcn/ui Calendar inside Popover. Historical queries, chart ranges, and CSV export combine it with ReUI TimePickerColumns and TimePickerPanel in the same popover; minutes can be selected individually. Show Thai month names and restrict unavailable future dates. Patient birth date uses the same Calendar without time.

- Overview: show device counts, status, last reading time, and the most urgent devices first.
- Detail: show the latest value and timestamp together, followed by chart history and controls.
- Show a stale state when a reading exceeds the agreed freshness threshold. Never present an old value as live.
- The detail page separates missing readings, historical selection, stale readings (over 30 seconds in the current view), critical readings, and fresh readings. Always show the reading timestamp beside the state. On narrow screens, place status and vital values before patient metadata, export, and charts.
- The public home page describes this as a demonstration with simulated data. Do not show unverified accuracy or uptime claims.
- Use clear chart units, accessible legends, and gaps for missing data.
- The detail view's “all” chart mode uses separate heart rate, temperature, battery, and posture panels. Each panel has one Y axis, a visible title and unit, and a number of short time labels adapted to its measured width. Stack panels on phones and use two columns only when space permits. Keep the point count outside the plot area.
- Prefer short, interruptible feedback. Respect reduced-motion settings.
- Validate desktop, tablet, and mobile layouts; re-order information by priority on narrow screens.

The project uses Tailwind CSS 4. Define UI color tokens in `src/app/globals.css` rather than adding a Tailwind 3 configuration file.
