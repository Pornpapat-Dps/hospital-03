# Sensor data contract

The Docker mode below uses InfluxDB and Node-RED. Cloud demo mode stores the same
fields in Supabase PostgreSQL table `sensor_reading` and generates fictional
readings with Supabase Cron once per minute. Select it with
`SENSOR_BACKEND=postgres`; see `docs/supabase-deployment.md`.

The current API expects **one InfluxDB measurement per `device_id`**. The initial simulator uses `sensor-001`, `sensor-002`, and `sensor-003`; each ID also exists in PostgreSQL `device.device_id`. New IDs use letters, digits, `_`, or `-` and are 3–64 characters long. IDs cannot be edited. A paused ID is resumed from its existing record.

| Field | Type | Unit / meaning |
| --- | --- | --- |
| `heart_rate` | integer | beats per minute |
| `temperature` | float | degrees Celsius |
| `BatteryPercent` | integer | percent, 0–100 |
| `posture` | integer | 0 resting, 1 standing/walking, 2 fast movement, 3 fall |

Each point uses a Unix timestamp in seconds. Node-RED obtains the active IDs that currently have an active patient assignment from `/api/device-registry` using its simulator key and sends a point for each every five seconds. Authenticated users see both active and paused devices in the management list. A new device appears as an InfluxDB measurement after a patient is assigned and its first point is written. Pausing stops new points; resuming writes to the same measurement. The current simulator values are fictional and intended for UI and pipeline testing only.

The overview API returns no sensor values for an unassigned device, even if old points exist. A newly assigned device waits for a point recorded after the assignment time. The overview API reads the latest point from the last hour for current mode. With `at=<ISO 8601>`, it reads the latest point in the preceding 24 hours ending at the selected time, up to 30 days ago. Detail history reads by measurement. Changing measurement or field names requires matching changes in `node-red/flows.json`, `src/app/api/assign-device/route.js`, chart components, and this document.

The current-mode Dashboard uses demo alert thresholds: heart rate below 60 or above 100 bpm, temperature below 35.5 or above 37.8 °C, posture 3 (fall), and battery below 20%. Missing data more than 30 seconds after assignment or a reading older than 30 seconds raises a connection warning; stale readings are not checked against vital-sign thresholds. Alerts are calculated from the latest visible device readings, are not persisted, and are not clinical alarms.
