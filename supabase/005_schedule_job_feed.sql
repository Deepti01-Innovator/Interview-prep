-- Optional: run the 10-minute job feed from Supabase instead of Vercel Cron.
-- Vercel's free plan only allows daily cron jobs; Supabase's scheduler (pg_cron + pg_net) can call
-- the feed every 10 minutes at no extra cost.
--
-- 1. In Supabase: Database > Extensions, enable "pg_cron" and "pg_net".
-- 2. Replace YOUR-DOMAIN and YOUR_CRON_SECRET below (the same CRON_SECRET you set in your hosting), then run this.
-- 3. Remove the job-feed entry from vercel.json so it doesn't run twice.

select cron.schedule(
  'offerpath-job-feed',
  '*/10 * * * *',
  $$
  select net.http_get(
    url := 'https://YOUR-DOMAIN/api/cron/job-feed',
    headers := jsonb_build_object('Authorization', 'Bearer YOUR_CRON_SECRET'),
    timeout_milliseconds := 120000
  );
  $$
);

-- The weekly question research can run the same way:
select cron.schedule(
  'offerpath-question-research',
  '17 9 * * 1',
  $$
  select net.http_get(
    url := 'https://YOUR-DOMAIN/api/cron/refresh-questions',
    headers := jsonb_build_object('Authorization', 'Bearer YOUR_CRON_SECRET'),
    timeout_milliseconds := 120000
  );
  $$
);

-- To stop: select cron.unschedule('offerpath-job-feed');
