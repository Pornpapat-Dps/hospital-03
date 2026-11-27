# Deploy the complete stack on one VPS

This deployment runs the Next.js web app, PostgreSQL, InfluxDB 2.7, Node-RED, and Caddy on one Ubuntu server. Only Caddy's HTTP/HTTPS ports are public. The Compose network carries traffic between the app and databases; PostgreSQL has no host port, and the InfluxDB and Node-RED host ports remain bound to `127.0.0.1`.

This is a demonstration using fictional patients and simulated readings. Do not use it for clinical monitoring or real patient records.

## Prepare the VPS

1. Create an Ubuntu VPS with a public IPv4 address and SSH key access. Size it for the expected load; 2 vCPU, 4 GB RAM, and 50 GB storage is only an initial estimate for this demo. Monitor memory and disk use after launch.
2. Point an A record for the chosen domain (for example, `monitor.example.com`) to the VPS address. If an AAAA record exists, it must also point to a working IPv6 address on this VPS.
3. Allow inbound TCP 80 and 443. Restrict SSH to trusted addresses where possible. Do not open 3000, 5432, 8086, or 1880 to the internet.
4. Install Docker Engine and the Compose plugin using the [official Ubuntu instructions](https://docs.docker.com/engine/install/ubuntu/). Confirm `docker compose version` works.
5. Clone the repository on the VPS and create `.env` from `.env.example`. Add `SITE_DOMAIN=monitor.example.com`. Replace every example password and token with unique random values. Set `SMTP_USER` and `SMTP_PASSWORD` for Gmail OTP delivery. Keep `.env` readable only by the deployment account (`chmod 600 .env`); never commit it.

If transferring an existing deployment, make database and InfluxDB backups first. Docker images do not contain the data held in named volumes. A new VPS with fresh volumes gets the initialization SQL automatically. For existing PostgreSQL volumes, follow the migration instructions in `README.md` before using newer features.

## Deploy

From the repository root on the VPS:

```bash
./scripts/deploy-vps.sh
```

The script validates the combined Compose configuration, builds the web image (which runs tests, ESLint, and the Next.js build), then starts the services and checks the login page locally. A failed test or build stops before containers are updated. On subsequent releases, pull the reviewed Git commit and run the same script. Do not use `docker compose down -v` during an update: it removes persistent data.

Caddy uses `SITE_DOMAIN` to request and renew an HTTPS certificate. DNS must already resolve to this server, and ports 80/443 must be reachable. The public app is then at `https://<SITE_DOMAIN>`. The existing Vercel project is separate from this VPS deployment; do not point its production domain at the same app unless you intentionally change the architecture.

## Verify each release

1. Check `docker compose --env-file .env -f compose.yaml -f compose.production.yaml ps` and the public HTTPS login page.
2. Request an OTP and verify that it arrives. Test sign-in, admin/staff permissions, patient creation, and device assignment with fictional records.
3. Assign an active device to a fictional patient. Confirm Node-RED reports a successful InfluxDB write, the current dashboard displays a reading, and the historical view can retrieve it.
4. Check logs with `docker compose --env-file .env -f compose.yaml -f compose.production.yaml logs --tail=100 web node-red influxdb caddy`.

The Node-RED editor and InfluxDB UI are available only from the VPS loopback. Access them through an SSH tunnel when needed, for example `ssh -L 1880:127.0.0.1:1880 -L 8086:127.0.0.1:8086 user@server`, then open `http://127.0.0.1:1880` or `http://127.0.0.1:8086` on your computer. Do not make their admin UIs public.

## Data protection and operations

- Schedule native PostgreSQL (`pg_dump`) and InfluxDB (`influx backup`) backups to storage outside the VPS, encrypt them, and test restoration regularly. Back up Node-RED's `node-red-data` volume and the repository's flow file as well. Keep backups out of Git.
- Monitor disk space, container restarts, HTTPS certificate renewal, and successful simulator writes. Define how long to retain readings and backups.
- Do not copy the local `.env` to the server if it contains development secrets. Set new production values. If migrating existing InfluxDB data, preserve its organization, bucket, and authentication details during restore.

Useful references: [Docker Compose in production](https://docs.docker.com/compose/how-tos/production/), [Caddy automatic HTTPS](https://caddyserver.com/docs/automatic-https), [InfluxDB 2 backup](https://docs.influxdata.com/influxdb/v2/backup-restore/backup/), and [Node-RED editor security](https://nodered.org/docs/user-guide/runtime/securing-node-red).
