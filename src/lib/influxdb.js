import { InfluxDB } from "@influxdata/influxdb-client";

export function getInfluxDB() {
  const { INFLUX_URL: url, INFLUX_TOKEN: token, INFLUX_ORG: org, INFLUX_BUCKET: bucket } = process.env;
  if (!url || !token || !org || !bucket) {
    throw new Error('Missing InfluxDB configuration. Set INFLUX_URL, INFLUX_TOKEN, INFLUX_ORG, and INFLUX_BUCKET.');
  }

  const client = new InfluxDB({ url, token });
  return { queryApi: client.getQueryApi(org), bucket };
}
