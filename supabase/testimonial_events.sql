-- Testimonial tracking. Run once in the Supabase SQL editor of the
-- revstream-tracking project, BEFORE deploying the site.
-- Separate from public.events so the challenge funnel reports are unaffected.

begin;

create table public.testimonial_events (
  id            bigint generated always as identity primary key,
  created_at    timestamptz not null default now(),
  visitor_id    uuid not null,
  session_id    uuid not null,
  event         text not null,
  page          text not null,
  slug          text,
  name          text,
  value         integer,   -- percent for video_progress, seconds for video_watch
  utm_source    text, utm_medium text, utm_campaign text, utm_content text, utm_term text,
  fbclid        text,
  referrer      text,
  landing_url   text,
  ft_source     text, ft_medium text, ft_campaign text, ft_content text, ft_referrer text,
  ft_at         timestamptz,
  device        text,
  screen_w      integer,
  lang          text,
  tz            text,

  constraint testimonial_events_event_chk check (event in (
    'page_view','card_view','card_click','detail_view','video_play','video_progress','video_watch')),
  constraint testimonial_events_page_chk check (page in ('home','detail')),
  constraint testimonial_events_slug_chk check (event = 'page_view' or slug is not null),
  constraint testimonial_events_device_chk check (device is null or device in ('mobile','tablet','desktop')),
  constraint testimonial_events_value_chk check (value is null or value between 0 and 100000),
  constraint testimonial_events_len_chk check (
    coalesce(length(slug),0) <= 60 and coalesce(length(name),0) <= 200 and
    coalesce(length(utm_source),0) <= 200 and coalesce(length(utm_medium),0) <= 200 and
    coalesce(length(utm_campaign),0) <= 300 and coalesce(length(utm_content),0) <= 300 and
    coalesce(length(utm_term),0) <= 300 and coalesce(length(fbclid),0) <= 500 and
    coalesce(length(referrer),0) <= 500 and coalesce(length(landing_url),0) <= 1000 and
    coalesce(length(ft_source),0) <= 200 and coalesce(length(ft_medium),0) <= 200 and
    coalesce(length(ft_campaign),0) <= 300 and coalesce(length(ft_content),0) <= 300 and
    coalesce(length(ft_referrer),0) <= 500 and coalesce(length(lang),0) <= 20 and
    coalesce(length(tz),0) <= 60)
);

create index testimonial_events_created_at_idx on public.testimonial_events (created_at);
create index testimonial_events_slug_idx on public.testimonial_events (slug, event);

-- The browser key may only INSERT
alter table public.testimonial_events enable row level security;
revoke all on public.testimonial_events from anon, authenticated;
grant insert on public.testimonial_events to anon;
create policy "anon can insert testimonial events"
  on public.testimonial_events for insert to anon
  with check (created_at > now() - interval '1 minute' and created_at < now() + interval '1 minute');

create schema if not exists analytics;

-- One row per testimonial, most watched first
create view analytics.testimonial_stats as
select
  slug,
  (array_agg(name order by created_at desc))[1]                              as name,
  count(distinct visitor_id) filter (where event = 'card_view')              as saw_card,
  count(*)                   filter (where event = 'card_click')             as clicks,
  count(distinct visitor_id) filter (where event = 'card_click')             as unique_clickers,
  count(distinct visitor_id) filter (where event = 'detail_view')            as opened_story,
  count(*)                   filter (where event = 'video_play')             as plays,
  count(distinct visitor_id) filter (where event = 'video_play')             as unique_viewers,
  count(distinct visitor_id) filter (where event = 'video_progress' and value = 50)  as reached_50,
  count(distinct visitor_id) filter (where event = 'video_progress' and value = 100) as finished,
  round(coalesce(sum(value) filter (where event = 'video_watch'), 0) / 60.0, 1)      as minutes_watched,
  round(sum(value) filter (where event = 'video_watch')::numeric
        / nullif(count(distinct visitor_id) filter (where event = 'video_play'), 0)) as avg_seconds_per_viewer
from public.testimonial_events
where slug is not null
group by slug
order by minutes_watched desc, plays desc;

revoke all on analytics.testimonial_stats from anon, authenticated;

commit;

-- Results:  select * from analytics.testimonial_stats;
