-- `email_verified_at` is the source of truth for whether a person is verified. A write that
-- sets or clears the timestamp decides `email_verified`; only a write that changes the boolean
-- alone (Better Auth writes only the boolean) decides the timestamp. Migration 0001 had the
-- boolean decide, which left a person with only `email_verified_at` set unverified.
create or replace function people_keep_in_step() returns trigger language plpgsql as $$
begin
	if tg_op = 'INSERT' then
		if new.email_verified_at is not null then
			new.email_verified := true;
		elsif new.email_verified then
			new.email_verified_at := now();
		end if;
	elsif new.email_verified_at is distinct from old.email_verified_at then
		new.email_verified := new.email_verified_at is not null;
	elsif new.email_verified is distinct from old.email_verified then
		new.email_verified_at := case when new.email_verified then now() else null end;
	end if;
	-- Better Auth writes an empty name for a person who has not chosen one.
	new.display_name := nullif(btrim(new.display_name), '');
	return new;
end;
$$;
