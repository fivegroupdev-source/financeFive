CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

SELECT cron.schedule(
  'process-mercadopago-authorized-payments',
  '* * * * *',
  $$
    SELECT net.http_post(
      url := 'https://ukaentmnuqmfjyykbxxm.supabase.co/functions/v1/process-mercadopago-authorized-payments',
      headers := '{"Content-Type": "application/json"}'::jsonb,
      body := '{}'::jsonb
    );
  $$
);
