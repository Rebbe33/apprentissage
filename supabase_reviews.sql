-- SkillForge — Cartes de révision (répétition espacée)
-- À exécuter UNE FOIS dans l'éditeur SQL du projet Supabase qui contient déjà la table `domains`.
-- (Table nommée skill_reviews pour ne pas entrer en conflit avec d'autres applis du même projet.)

create table if not exists public.skill_reviews (
  id             uuid primary key default gen_random_uuid(),
  domain_id      text not null references public.domains(id) on delete cascade,
  step_id        text not null,                 -- id du palier (étape) dans l'arbre
  step_name      text not null,                 -- copie du nom, au cas où le palier est supprimé
  question       text not null,
  answer         text not null,
  type           text not null default 'rappel' check (type in ('rappel', 'pratique')),
  box            int  not null default 0,       -- 0 = nouvelle / oubliée … 5 = bien ancrée
  due_date       date not null default current_date,
  last_reviewed  timestamptz,
  reps           int  not null default 0,
  lapses         int  not null default 0,       -- nombre de « j'ai oublié »
  created_at     timestamptz not null default now()
);

create index if not exists skill_reviews_due_idx    on public.skill_reviews(due_date);
create index if not exists skill_reviews_step_idx   on public.skill_reviews(step_id);
create index if not exists skill_reviews_domain_idx on public.skill_reviews(domain_id);

-- Même politique que `domains` pour l'instant (pas d'authentification) :
alter table public.skill_reviews enable row level security;

create policy "allow_all" on public.skill_reviews
  for all
  using (true)
  with check (true);
