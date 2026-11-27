import assert from 'node:assert/strict';
import test from 'node:test';

test('InfluxDB configuration is checked when a request uses it, not during module import', async () => {
  const saved = Object.fromEntries(
    ['INFLUX_URL', 'INFLUX_TOKEN', 'INFLUX_ORG', 'INFLUX_BUCKET'].map((key) => [key, process.env[key]])
  );

  try {
    for (const key of Object.keys(saved)) delete process.env[key];
    const { getInfluxDB } = await import('../src/lib/influxdb.js');
    assert.throws(getInfluxDB, /Missing InfluxDB configuration/);
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
