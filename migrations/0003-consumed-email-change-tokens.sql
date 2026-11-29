-- Email-change links are stateless signed tokens, so Better Auth cannot mark one used. Its
-- binding to the old address stops a replay only until the address changes back (A to B to A
-- makes the first link valid again). Each confirmed token's hash is recorded here, and a token
-- already recorded is refused. Tokens last 24 hours, so old rows are pruned after two days.
create table consumed_email_change_tokens (
	token_hash text primary key,
	consumed_at timestamptz not null default now()
);

create index consumed_email_change_tokens_consumed_at_index
	on consumed_email_change_tokens (consumed_at);
