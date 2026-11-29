-- Authentication schema: people, administrators and the tables Better Auth needs for sessions,
-- verification tokens, accounts and passkeys. The Better Auth user model is mapped onto
-- `people`, so `people.id` is the only identity other records reference. Later migrations add
-- the other tables and must not recreate these.

create table people (
	id uuid primary key default gen_random_uuid(),
	-- Normalized by the application and enforced here: trimmed and lowercase.
	email text not null,
	-- `email_verified` is the flag Better Auth reads and writes. `email_verified_at` is the
	-- value the application reads; the trigger below keeps the two in step.
	email_verified boolean not null default false,
	email_verified_at timestamptz,
	display_name text,
	-- Required by the Better Auth user model; nothing in the product uses it.
	image text,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),
	constraint people_email_normalized check (email <> '' and email = lower(btrim(email))),
	constraint people_email_unique unique (email)
);

create function people_keep_in_step() returns trigger language plpgsql as $$
begin
	if new.email_verified then
		new.email_verified_at := coalesce(new.email_verified_at, now());
	else
		new.email_verified_at := null;
	end if;
	-- Better Auth writes an empty name for a person who has not chosen one.
	new.display_name := nullif(btrim(new.display_name), '');
	return new;
end;
$$;

create trigger people_keep_in_step
	before insert or update on people
	for each row execute function people_keep_in_step();

create table administrators (
	person_id uuid primary key references people (id) on delete cascade,
	granted_at timestamptz not null default now()
);

create table sessions (
	id uuid primary key default gen_random_uuid(),
	user_id uuid not null references people (id) on delete cascade,
	token text not null unique,
	expires_at timestamptz not null,
	ip_address text,
	user_agent text,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

create index sessions_user_id_index on sessions (user_id);

create table accounts (
	id uuid primary key default gen_random_uuid(),
	user_id uuid not null references people (id) on delete cascade,
	account_id text not null,
	provider_id text not null,
	access_token text,
	refresh_token text,
	id_token text,
	access_token_expires_at timestamptz,
	refresh_token_expires_at timestamptz,
	scope text,
	password text,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

create index accounts_user_id_index on accounts (user_id);

-- Sign-in tokens are issued before the person exists and passkey challenges are anonymous, so
-- a verification row cannot reference `people.id`. Better Auth keys these rows by identifier.
create table verifications (
	id uuid primary key default gen_random_uuid(),
	identifier text not null,
	value text not null,
	expires_at timestamptz not null,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

create index verifications_identifier_index on verifications (identifier);

create table passkeys (
	id uuid primary key default gen_random_uuid(),
	name text,
	public_key text not null,
	user_id uuid not null references people (id) on delete cascade,
	credential_id text not null unique,
	counter integer not null,
	device_type text not null,
	backed_up boolean not null,
	transports text,
	created_at timestamptz default now(),
	aaguid text
);

create index passkeys_user_id_index on passkeys (user_id);

-- Where an administrator's passkey verification lives. One row per session that verified, so
-- ending the session ends the verification. `verified_at` starts the eight-hour limit and
-- `last_request_at` the thirty-minute inactivity window.
create table administrator_verifications (
	session_id uuid primary key references sessions (id) on delete cascade,
	person_id uuid not null references people (id) on delete cascade,
	verified_at timestamptz not null,
	last_request_at timestamptz not null
);

create index administrator_verifications_person_id_index on administrator_verifications (person_id);

-- Authentication emails captured in preview and development instead of being sent.
create table test_inbox (
	id bigint generated always as identity primary key,
	to_address text not null,
	subject text not null,
	text_body text not null,
	created_at timestamptz not null default now()
);

create index test_inbox_to_address_index on test_inbox (to_address, created_at desc);
