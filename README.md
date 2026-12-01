# Hospital sensor dashboard

A local demonstration of patient sensor monitoring. Node-RED generates fictional readings, InfluxDB stores time-series data, PostgreSQL stores devices and patient assignments, and the existing Next.js app displays the Dashboard.

## Requirements

- Docker Engine with Docker Compose
- Free local ports 3000, 1880, and 8086
- A Gmail account with 2-Step Verification and an App Password for sending login OTPs

## Start

1. Copy `.env.example` to `.env`.
2. Replace all example passwords, the InfluxDB token, and `JWT_SECRET` with strong local values. Set `BOOTSTRAP_ADMIN_EMAIL` to the allowed first admin email. Set `SMTP_USER` to the sending Gmail address and `SMTP_PASSWORD` to its Google App Password (16 characters, without spaces). Do not commit `.env` or share the App Password in chat. If App Passwords are unavailable, check that 2-Step Verification is enabled and that the account permits App Passwords. See [Google App Passwords](https://myaccount.google.com/apppasswords).
3. Run `docker compose up --build -d`.
4. Open http://localhost:3000/auth/register to create the first admin account using that email, then sign in with an email OTP at http://localhost:3000/auth/login. Later accounts are created by an admin. The Dashboard at http://localhost:3000/PatientMonitor requires sign-in. Node-RED is at http://localhost:1880 and InfluxDB is at http://localhost:8086. Login OTPs arrive in the user's email inbox.

The first run creates four fictional patient/device pairs: normal pulse, slow pulse, fast pulse, and fall posture. Node-RED writes a reading every five seconds only for active devices assigned to active patients. Unassigned devices show no sensor readings. To assign a free sensor, select a patient; its location and model come from the device record. You can also add a new patient with HN and name. For an existing local PostgreSQL volume, run `docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < docker/postgres/07-demo-scenarios.sql` to add the missing fictional scenario records without resetting the volume, then restart Node-RED. All demo readings and patient choices are fictional.

After signing in as admin, use **จัดการทีม** to create/edit/enable/disable staff or admins and assign devices visible to each staff member. Then use **จัดการผู้ป่วย** on the Dashboard to search, add, edit, or pause patient tracking. Only HN and name are required. Patient profiles, device inventory, and the number of sensors are stored in PostgreSQL; InfluxDB stores time-series measurements. HN stays fixed after creation because assignments use it as their key. Pausing a patient releases currently assigned sensors and hides that patient from the sensor assignment list, while retaining the profile and history in the management list. **กลับมาติดตาม** restores the same HN; assign a sensor again when needed.

Staff can use **เพิ่มผู้ป่วย** to create a patient with HN and name. Patient listing, edits, removal, and device assignments remain admin operations. The Dashboard notification button lists simulated vital-sign, fall, low-battery, and stale-data warnings for devices visible to the signed-in user.

## Dashboard history and device management

- The Dashboard opens in **current** mode and refreshes every five seconds by default. Change the refresh control to 10, 30, or 60 seconds, enter a custom whole number from 2–300 seconds, or choose manual refresh. **รีเฟรชตอนนี้** fetches immediately. Choose a local date and time, then **ดูย้อนหลัง**, to see the latest reading at or before that instant for each active device. The history selector supports the last 30 days and does not auto-refresh. The sensor values come from InfluxDB; assignment information is evaluated at the selected time.
- **จัดการอุปกรณ์** adds a device with a stable ID, location, and model. Node-RED discovers active IDs from the internal registry every five seconds. After assigning a patient, its first simulated write creates the device measurement in InfluxDB; the Dashboard then shows the reading.
- Edit changes location and model. The ID stays fixed because it is the InfluxDB measurement name.
- **หยุดใช้งาน** stops simulated writes, ends an active patient assignment, and hides the device from the current Dashboard. **เปิดใช้งาน** restores the same device ID and resumes Node-RED simulation within a few seconds. Previous readings remain in InfluxDB. Assign a patient again if needed after resuming. Historical snapshots respect each active period.
- For an existing PostgreSQL volume, run `docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < docker/postgres/002-device-active.sql` once before using device management. A fresh volume gets the columns from `docker/postgres/init.sql`.
- For an existing PostgreSQL volume, run `docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < docker/postgres/003-patient-active.sql` once before using patient management.
- For an existing PostgreSQL volume, run `docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < docker/postgres/004-device-active-period.sql` once before using pause/resume. Apply `docker/postgres/02-auth.sql` the same way for OTP and staff permissions. This keeps existing data.

## Check the data path

- Run `docker compose ps` and confirm all four services are running.
- In Node-RED, the **InfluxDB response status** debug node should show HTTP `204` for successful writes after assigning a patient.
- After signing in, open `http://localhost:3000/api/assign-device`; the JSON should list the three devices and `sensor_data` only for assigned devices. Without a session this API returns 401.
- Open the Dashboard and check that its values and timestamps update.

Run `docker compose logs -f node-red influxdb web` to inspect failures. The environment variables and exact field names are documented in `docs/data-contract.md`.

## Checks before deployment

`npm run build` runs the automated tests and ESLint before Next.js builds. A failed check stops the build, including Vercel's default Next.js build. GitHub Actions runs the same command for pull requests and pushes to `main`, and validates the Compose configuration with `.env.example`. For a deployed system, also verify login OTP, patient assignment, Node-RED writes, current readings, and historical queries against the deployed services before treating the release as ready.

To run the complete stack on one VPS, follow [`docs/vps-deployment.md`](docs/vps-deployment.md). Its `compose.production.yaml` overlay adds Caddy for public HTTPS while keeping the databases and Node-RED editor private. Run `./scripts/deploy-vps.sh` for each release; its web image build repeats the automated checks before starting the updated containers.

For a hosted demo without a VPS, follow [`docs/supabase-deployment.md`](docs/supabase-deployment.md). The cloud build uses Supabase PostgreSQL for application records and simulated sensor history, while local Docker continues using InfluxDB and Node-RED. Select the cloud backend with `SENSOR_BACKEND=postgres`; leave it unset for Docker.

## Stop or reset

`docker compose down` stops containers and retains data. `docker compose down -v` deletes the local database and Node-RED volumes; use it only when you intentionally want to reset this demo. PostgreSQL initialization scripts run only when a fresh volume is created.

## Project documentation

- `AGENTS.md`: instructions for agents working in this repository
- `docs/architecture.md`: services, data flow, and delivery sequence
- `docs/data-contract.md`: InfluxDB measurement and field names
- `docs/design-system.md`: Dashboard visual direction and color roles
- `docs/vercel-deployment.md`: prerequisites and steps for hosting the web app on Vercel
- `docs/vps-deployment.md`: single-server Docker Compose deployment, HTTPS, and operations

## Current scope

This is a local demo, not a clinical monitoring system. It uses simulated sensor values. Before deploying to a server, add access controls for Node-RED and InfluxDB, TLS, backups, operational monitoring, and a review of data handling and alerts.
