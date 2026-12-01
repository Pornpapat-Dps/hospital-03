# Cloud demo alongside local Docker

The same source supports two modes. Local Docker keeps PostgreSQL, InfluxDB,
Node-RED, and the web app as before. For a hosted demo, Vercel runs the web app
and Supabase PostgreSQL stores both application records and simulated readings.
Set `SENSOR_BACKEND=postgres` only in Vercel; leave it unset locally. The existing
Docker Compose file and Node-RED flow remain unchanged.

## Create the Supabase database

1. Create a Supabase project. Use a separate project for this demo. In the SQL
   Editor, run `docker/postgres/init.sql`, `docker/postgres/02-auth.sql`,
   `docker/postgres/05-simulated-readings.sql`, and
   `docker/postgres/06-supabase-lockdown.sql`, in that order. These files create
   fictional seed patients and devices. Run the prepared
   `docker/postgres/08-supabase-demo-data.sql` in Supabase SQL Editor to add four scenario
   assignments, 24 hours of fictional history, and the updated minute-by-minute
   generator. The lockdown file prevents browser API
   roles from reading the app's tables; the app continues to use server-side SQL.
2. If preserving local PostgreSQL records, export data from the local database
   and import it after creating the schema. Exclude the three fictional seed
   patients/devices if their IDs already exist. Do not import InfluxDB data when
   starting fresh simulated history. Keep the existing local database and its
   backup until the hosted app has been verified.
3. Enable Supabase Cron. Run
   `SELECT cron.schedule('demo-readings', '* * * * *', 'SELECT public.generate_demo_readings()');`
   in the SQL Editor. Optional 30-day retention:
   `SELECT cron.schedule('demo-retention', '0 2 * * *', $$DELETE FROM public.sensor_reading WHERE recorded_at < now() - interval '30 days'$$);`
   Readings are generated every minute only for active assigned devices. A new
   assignment may take up to a minute to show its first reading. The existing
   Set the cloud build's stale threshold to 150 seconds as described below.
   The four scenario devices show normal pulse, slow pulse, fast pulse, and fall;
   abnormal readings raise in-app alerts for signed-in caregivers. This demo
   does not send separate email or SMS alerts.

## Configure Vercel

Import the repository as a Next.js project. Set these **Production** variables:

| Variable | Value |
| --- | --- |
| `SENSOR_BACKEND` | `postgres` |
| `NEXT_PUBLIC_SENSOR_STALE_MS` | `150000` (allows for one-minute Cron cadence) |
| `DATABASE_URL` | Supabase **Transaction pooler** URI from Connect (port 6543) |
| `JWT_SECRET` | Long random secret; keep the old value only if preserving sessions is necessary |
| `BOOTSTRAP_ADMIN_EMAIL` | Email allowed to register the first admin |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | OTP email settings |

Do not set `INFLUX_*` or `SIMULATOR_KEY` for cloud mode. Keep all credentials
in Vercel settings, not Git. The database URL is used only on the server. A
transaction pooler is appropriate for Vercel's short-lived functions; the app
limits its `pg` pool to one connection in cloud mode.

## Verify

1. Register or sign in and receive the OTP email.
2. Create or select a fictional patient and assign an active sensor.
3. After the next Cron run, verify `sensor_reading` has a row and the Dashboard
   and detail history display it.
4. Check that the browser cannot query the Supabase tables directly with the
   anon key. Monitor database size and Cron job results.

To continue local development, run `docker compose up --build -d` with the
existing `.env` and leave `SENSOR_BACKEND` unset. Local data remains in the
Docker volumes. The cloud and local databases are separate; changes made in
one do not automatically synchronize to the other.
