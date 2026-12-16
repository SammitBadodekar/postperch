create table if not exists workspace (
 owner text primary key references "user"(id) on delete cascade,
 pro_until timestamptz, customer text, subscription text, suspended boolean not null default false,
 billing_at timestamptz
);
create table if not exists inbox (
 id uuid primary key default gen_random_uuid(), owner text not null references workspace on delete cascade,
 address text unique not null, created timestamptz default now(), retired timestamptz,
 unique(owner,id)
);
create table if not exists api_key (
 id uuid primary key default gen_random_uuid(), owner text not null references workspace on delete cascade,
 inbox_id uuid, label text not null, digest text unique not null, created timestamptz default now(),
 foreign key(owner,inbox_id) references inbox(owner,id) on delete cascade
);
create table if not exists usage (
 owner text references workspace on delete cascade, day date default current_date,
 received int default 0, sent int default 0, bytes bigint default 0, primary key(owner,day)
);
create table if not exists message (
 id uuid primary key default gen_random_uuid(), owner text not null, inbox_id uuid not null,
 foreign key(owner,inbox_id) references inbox(owner,id) on delete cascade,
 provider text not null, direction text not null, sender text not null, recipient text not null,
 subject text not null, body text not null, headers jsonb, size int not null, created timestamptz default now(),
 unique(inbox_id,provider)
);
create index if not exists mail_by_owner on message(owner,created desc);
create table if not exists attachment (
 id uuid primary key default gen_random_uuid(), message_id uuid references message on delete cascade,
 filename text not null, mime text not null, data bytea not null
);
create index if not exists files_by_mail on attachment(message_id);
create table if not exists event (
 id bigserial primary key, owner text not null, inbox_id uuid not null, kind text not null,
 message_id uuid references message on delete cascade, created timestamptz default now()
);
create index if not exists events_by_owner on event(owner,id);
create table if not exists hook (
 id uuid primary key default gen_random_uuid(), owner text not null references workspace on delete cascade,
 url text not null, secret text not null
);
create table if not exists delivery (
 hook_id uuid references hook on delete cascade, event_id bigint references event on delete cascade,
 attempts int default 0, due timestamptz default now(), primary key(hook_id,event_id)
);
create table if not exists listener (
 id uuid primary key default gen_random_uuid(), owner text references workspace on delete cascade, expires timestamptz not null
);
create table if not exists domain_claim (
 owner text primary key references workspace on delete cascade, domain text not null, proof text not null,
 verified_at timestamptz, enabled boolean not null default false
);
create unique index if not exists domain_verified on domain_claim(domain) where verified_at is not null;
create table if not exists support_delivery(digest text primary key, created timestamptz default now());
create table if not exists retired_address(digest text primary key);
create table if not exists inbox_creation(owner text references workspace on delete cascade, created timestamptz default now());
create index if not exists inbox_creation_by_owner on inbox_creation(owner,created);
