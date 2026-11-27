# Deploy the web app to Vercel Hobby

Vercel can host this Next.js web app and its API routes without Kubernetes. The local Docker Compose stack is still useful for development. PostgreSQL, InfluxDB, and Node-RED must run on separate, reachable services in production; Vercel does not run `compose.yaml` or persist its Docker volumes.

For a free prototype, use Vercel Hobby for Next.js, a free hosted PostgreSQL database (for example Neon), InfluxDB Cloud TSM Free for time-series readings, and a continuously running free cloud VM (for example Oracle Always Free) for Node-RED. Check current service limits before signing up. InfluxDB Cloud TSM Free retains data for 30 days, matching the Dashboard's current history window. The services remain separate from the local Docker volumes; migrating existing data requires an explicit export/import.

## Before deploying

1. Put this version of the project in a Git repository connected to Vercel. Import the repository as a **Next.js** project with the repository root as the project root. No `vercel.json` is required.
2. Provision PostgreSQL and InfluxDB with persistent storage, TLS, backups, and network access for the Vercel functions. Run the SQL files in `docker/postgres/` in their documented order. Do not point Vercel at `postgres`, `influxdb`, or `127.0.0.1`; those names only work inside the local Compose network.
3. Host Node-RED on a continuously running server or container. Set its `WEB_API_URL` to the deployed HTTPS web origin, such as `https://example.vercel.app`, and `INFLUXDB_URL` to the production InfluxDB HTTPS origin. Its `SIMULATOR_KEY` must equal the Vercel value. Set `INFLUXDB_TOKEN`, `INFLUXDB_ORG`, and `INFLUXDB_BUCKET` for the same production bucket.
4. Set Vercel **Production** environment variables before the first build. Use the actual production credentials, entered in Vercel settings, never in Git:

   | Purpose | Variables |
   | --- | --- |
   | PostgreSQL | `DATABASE_URL` **or** `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`; also `DB_SSL` when required |
   | InfluxDB | `INFLUX_URL`, `INFLUX_TOKEN`, `INFLUX_ORG`, `INFLUX_BUCKET` |
   | Auth and simulator | `JWT_SECRET`, `SIMULATOR_KEY`, `BOOTSTRAP_ADMIN_EMAIL` |
   | Email OTP | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` |

   `INFLUX_URL` must be an HTTPS address reachable from Vercel. Gmail App Password belongs in `SMTP_PASSWORD`, without spaces. Use different random values for `JWT_SECRET` and `SIMULATOR_KEY`. Set equivalent values for Preview only if Preview has separate test databases; do not connect previews to patient data.
5. Deploy, then test registration or login OTP, patient and device lists, one simulated write from Node-RED, current readings, and historical range queries. The web app will be incomplete until both databases and Node-RED are reachable.

## Current deployment gap

The present `compose.yaml` binds InfluxDB and Node-RED to localhost and gives the web app private Compose hostnames. The existing `.env` is for the local stack. The Vercel project exists, but production database addresses and a continuously running Node-RED service are still needed before the public Dashboard can show live readings. Keep production databases and Node-RED behind access controls; do not expose their admin interfaces publicly just to make the web app connect.

## Notes

- Vercel builds the Next.js source, not the `Dockerfile`. The app validates InfluxDB variables when an API request uses InfluxDB, so the build can finish before the cloud services are configured. Set all production variables before testing or using the Dashboard.
- After changing Vercel environment variables, redeploy to apply the new values.
- The simulator runs in Node-RED, not in a Vercel function. A function is invoked by a request and is not a continuously running process.
