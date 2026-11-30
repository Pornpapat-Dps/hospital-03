// Public build-time setting: 30 seconds for local Docker, 150 for minute Cron.
export const staleAfterMs = Number(process.env.NEXT_PUBLIC_SENSOR_STALE_MS) || 30000;
export const staleAfterSeconds = Math.round(staleAfterMs / 1000);
    
