create extension if not exists pg_cron;
-- 20:00 UTC is 6 am in Queensland, all year.
select cron.schedule('morning', '0 20 * * *', 'select private.morning()');
