# Agent working agreement

Read `README.md`, `docs/architecture.md`, `docs/data-contract.md`, and `docs/design-system.md` before changing this project.

## Scope and source of truth

- `compose.yaml` defines the local services and network names.
- `docs/data-contract.md` defines the sensor measurement and field names. Update the Node-RED flow, API, and this document together when changing them.
- `docs/design-system.md` defines UI colors and behavior. Apple-inspired restraint, legibility, and immediate feedback are the visual direction. Do not introduce a competing design system.
- Keep changes small and tied to the requested task. Do not rewrite unrelated pages or database code.

## Before finishing

- Run `npm run lint` and `npm run build` for web changes.
- Run `docker compose config` and check all four services when Docker is available.
- For data changes, verify Node-RED writes a point, InfluxDB receives it, the API returns it, and the Dashboard displays it.
- Check loading, empty, error, stale, normal, and critical states for UI work. Verify desktop and mobile widths, keyboard focus, and readable color contrast.
- Record any check that could not run. Never claim unobserved behavior was verified.

Use fictional sensor and patient data only. Never commit `.env`, credentials, tokens, or real patient records.
