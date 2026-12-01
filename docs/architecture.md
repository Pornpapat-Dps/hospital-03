# Architecture

```text
Node-RED simulator → InfluxDB 2.7 → Next.js API → Dashboard
                                 PostgreSQL ──┘
```

Node-RED requests the active device registry from the Next.js API every five seconds, then writes one simulated reading per device with an active patient assignment to InfluxDB. InfluxDB stores time-series measurements. PostgreSQL stores device records, patients, users, assignments, staff device permissions, OTP state, and admin audit entries. The Next.js API joins sensor values with device and assignment metadata for the Dashboard. The browser does not connect directly to either database. A separate `SIMULATOR_KEY` permits only Node-RED to read the internal registry without a user session.

The Dashboard queries the latest values or a snapshot at a selected time within the last 30 days. Current mode polls at the selected interval (five seconds by default) or only when manually refreshed; snapshot mode never polls. Paused devices are hidden from the current overview. `device_active_period` records each running interval so snapshots reflect pauses and resumes. Old InfluxDB points remain, and device IDs stay immutable. Existing volumes need `docker/postgres/002-device-active.sql` and `docker/postgres/004-device-active-period.sql`.

Patient management uses PostgreSQL for create, list, profile edits, and a reversible tracking status. HN is immutable because assignments reference it. Pausing tracking sets `active=false` and discharges active assignments in one transaction, preserving historical assignments and readings. The management list still shows paused patients and can resume them with the same HN; resuming does not automatically reconnect a sensor. Only active patients appear in the sensor assignment list. Apply `docker/postgres/003-patient-active.sql` to existing volumes.

Docker Compose starts `web`, `node-red`, `influxdb`, and `postgres`. Service names are the internal DNS names. The web app, Node-RED editor, and InfluxDB UI are bound to host loopback. OTP email is sent through Gmail SMTP using `SMTP_USER` and `SMTP_PASSWORD` from the ignored `.env` file. Named volumes retain database and Node-RED state across restarts. PostgreSQL initialization runs only when its volume is empty.

The first admin account is created at `/auth/register` only for `BOOTSTRAP_ADMIN_EMAIL`; later public registration is disabled. Admin creates staff or additional admins at `/admin` and controls each staff member’s device access and active state. Sign-in uses a six-digit email OTP delivered through Gmail SMTP, then sets an HTTP-only session cookie. OTPs expire after five minutes, have a five-attempt limit, and are single use. `/PatientMonitor` and its detail pages redirect unauthenticated visitors to `/auth/login`; patient and sensor APIs return 401 without a valid session. Staff can create patient records; patient listing, edits, removal, and device management require admin. Staff can read only assigned devices, enforced in the API. Disabled users lose access immediately. Assignments use an existing patient HN or create a new fictional patient with HN and name.

## Delivery sequence

1. Start the four services and confirm health checks.
2. Confirm Node-RED sends a write with HTTP 204.
3. Confirm the Dashboard API returns the seeded devices and current readings.
4. Improve stale and critical status logic, then redesign overview and detail pages.
5. Verify responsive layouts, accessibility, and failure states before deployment.

The local Compose file can be combined with `compose.production.yaml` on one VPS. Caddy publishes only the web app through HTTPS; database and Node-RED access stays on the internal network or host loopback. See `docs/vps-deployment.md` for setup, release checks, backup, and operational requirements.
