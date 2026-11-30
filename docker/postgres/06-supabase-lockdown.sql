-- Apply only to Supabase. The app uses server-side SQL, not Supabase's browser API.
DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'patient', 'device', 'device_active_period', 'assign_device',
    'users', 'staff_device_access', 'login_otp', 'admin_audit', 'sensor_reading'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', table_name);
  END LOOP;
END $$;
