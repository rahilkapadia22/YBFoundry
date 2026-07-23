create extension if not exists pgcrypto;

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  full_name text not null,
  email text not null,
  linkedin_url text,
  portfolio_url text,
  college text not null,
  degree text not null,
  graduation_date text not null,
  gpa text,
  advanced_coursework text,
  source text not null check (source in ('linkedin', 'friend', 'search', 'social', 'other')),
  why_yb text not null,
  initiative text not null,
  rapid_learning text not null,
  ai_use text not null,
  problem_space text not null,
  anything_else text
);

alter table public.applications enable row level security;

create index if not exists applications_created_at_idx
  on public.applications (created_at desc);

comment on table public.applications is
  'Founder Fellowship applications. Writes are performed only by the Vercel server function using the Supabase secret key.';
