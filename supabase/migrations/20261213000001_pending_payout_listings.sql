-- Listings stay hidden until the host's payout is set up.
--
-- A listing is only visible to guests (is_active = true) while its host can be
-- paid. Until then it sits in status 4, "Pending payout", and goes live by itself
-- the moment the host's payout account is complete (and hides again if the
-- account is later rejected or removed). This is enforced here, in the database,
-- so the website, the mobile app and any admin tool all follow the same rule.
--
-- "Payout complete" is the rule the booking check already uses
-- (hostHasPayoutAccount in src/lib/services/hostPayoutReadiness.ts): a Razorpay
-- account and product, a stakeholder where the business type needs one, and the
-- account not rejected.
--
-- Status meanings: 1 Working, 2 Paused, 3 Deleted, 4 Pending payout. A host who
-- pauses a listing themselves (is_active = false, status 1) is never touched.

insert into hostiggo_testing_schema.listing_status (listing_status, status_name)
values (4, 'Pending payout')
on conflict (listing_status) do nothing;

create or replace function hostiggo_testing_schema.host_payout_complete(p_host uuid)
returns boolean
language sql stable security definer
set search_path = hostiggo_testing_schema, public
as $$
  select coalesce((
    select p.razorpay_account_id is not null
       and p.razorpay_product_id is not null
       and p.status is distinct from 'rejected'
       and (
         p.razorpay_stakeholder_id is not null
         or coalesce(p.business_type, 'individual') not in ('individual', 'proprietorship')
       )
    from hostiggo_testing_schema.host_payout_methods p
    where p.host_uuid = p_host
    limit 1
  ), false);
$$;

-- Moves a host's listings between Working and Pending payout to match their payout.
create or replace function hostiggo_testing_schema.sync_host_listing_visibility(p_host uuid)
returns integer
language plpgsql security definer
set search_path = hostiggo_testing_schema, public
as $$
declare
  changed integer := 0;
begin
  if p_host is null then
    return 0;
  end if;
  if hostiggo_testing_schema.host_payout_complete(p_host) then
    update hostiggo_testing_schema.listings
       set is_active = true, lisiting_status = 1
     where host_uuid = p_host and lisiting_status = 4 and delisted_at is null;
  else
    update hostiggo_testing_schema.listings
       set is_active = false, lisiting_status = 4
     where host_uuid = p_host and is_active and lisiting_status = 1 and delisted_at is null;
  end if;
  get diagnostics changed = row_count;
  return changed;
end;
$$;

-- Guard on the listings table: nothing can be made live, or created live, for a
-- host who can't be paid yet -- whatever client or admin tool does it.
create or replace function hostiggo_testing_schema.listings_payout_guard()
returns trigger
language plpgsql security definer
set search_path = hostiggo_testing_schema, public
as $$
begin
  if NEW.host_uuid is not null and NEW.delisted_at is null
     and not hostiggo_testing_schema.host_payout_complete(NEW.host_uuid) then
    if TG_OP = 'INSERT' then
      NEW.is_active := false;
      NEW.lisiting_status := 4;
    elsif NEW.is_active then
      NEW.is_active := false;
      NEW.lisiting_status := 4;
    end if;
  end if;
  return NEW;
end;
$$;

drop trigger if exists trg_listings_payout_guard on hostiggo_testing_schema.listings;
create trigger trg_listings_payout_guard
  before insert or update of is_active, host_uuid on hostiggo_testing_schema.listings
  for each row execute function hostiggo_testing_schema.listings_payout_guard();

-- When a host's payout changes, bring their listings in line.
create or replace function hostiggo_testing_schema.payout_methods_sync_listings()
returns trigger
language plpgsql security definer
set search_path = hostiggo_testing_schema, public
as $$
begin
  if TG_OP = 'DELETE' then
    perform hostiggo_testing_schema.sync_host_listing_visibility(OLD.host_uuid);
    return OLD;
  end if;
  perform hostiggo_testing_schema.sync_host_listing_visibility(NEW.host_uuid);
  if TG_OP = 'UPDATE' and OLD.host_uuid is distinct from NEW.host_uuid then
    perform hostiggo_testing_schema.sync_host_listing_visibility(OLD.host_uuid);
  end if;
  return NEW;
end;
$$;

drop trigger if exists trg_payout_sync_listings on hostiggo_testing_schema.host_payout_methods;
create trigger trg_payout_sync_listings
  after insert or update or delete on hostiggo_testing_schema.host_payout_methods
  for each row execute function hostiggo_testing_schema.payout_methods_sync_listings();

-- Internal helpers: not callable from the API.
revoke all on function hostiggo_testing_schema.host_payout_complete(uuid) from public, anon, authenticated;
revoke all on function hostiggo_testing_schema.sync_host_listing_visibility(uuid) from public, anon, authenticated;
revoke all on function hostiggo_testing_schema.listings_payout_guard() from public, anon, authenticated;
revoke all on function hostiggo_testing_schema.payout_methods_sync_listings() from public, anon, authenticated;

-- Bring every existing listing in line with its host's payout (hides the ones
-- whose host isn't set up). Safe to re-run.
select hostiggo_testing_schema.sync_host_listing_visibility(h.host_uuid)
from (select distinct host_uuid from hostiggo_testing_schema.listings where host_uuid is not null) h;
