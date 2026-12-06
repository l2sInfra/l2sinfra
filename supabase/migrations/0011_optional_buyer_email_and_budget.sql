-- ============================================================================
-- 0011 — A buyer no longer has to state a budget or an email
-- ============================================================================
--
-- The public insert policy carried two clauses that rejected a buyer enquiry
-- outright:
--
--   and (enquiry_type = 'sell' or budget_range is not null)
--   and (enquiry_type = 'sell' or email is not null)
--
-- Both were deliberate once. 0002 required a budget on the reasoning that "a
-- buyer must state a budget"; 0007 relaxed email for sellers only, after
-- seller enquiries were being silently rejected for leaving it blank.
--
-- The unified enquiry form asks three questions — name, phone, and what the
-- enquiry is about — and collapses the rest. Budget and email are now optional
-- in both directions, so these two clauses would reject a submission the form
-- presents as valid: the visitor fills it in, the insert fails, and they get an
-- error telling them to phone instead. That is the exact failure 0007 fixed for
-- sellers, and leaving it in place for buyers would be the same bug twice.
--
-- Everything else about the policy is unchanged and still enforced: status and
-- source are pinned, notes must be null, enquiry_type is constrained, and every
-- length bound stays. An email, WHEN GIVEN, must still look like an address —
-- optional is not unvalidated.
--
-- Takes effect immediately, no deploy needed. Apply BEFORE the deploy that
-- ships the unified form, or the form's first submission without a budget will
-- fail.
-- ============================================================================

drop policy if exists "public_submit_leads" on leads;

create policy "public_submit_leads" on leads
  for insert
  to anon, authenticated
  with check (
    status = 'new'
    and source = 'website'
    and notes is null
    and enquiry_type in ('buy', 'sell')
    -- The two clauses this migration exists to drop are deliberately absent.
    and length(full_name) between 2 and 100
    and (email is null or (length(email) between 5 and 255
         and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'))
    and length(phone) between 6 and 20
    and (message is null or length(message) <= 2000)
    and (budget_range is null or length(budget_range) <= 50)
    and length(property_interest) between 2 and 120
    and (preferred_location is null or length(preferred_location) <= 120)
  );

-- Verify: both of these must succeed after the change, and the second one is
-- the case that failed before it. Roll back by deleting the two rows.
insert into leads (full_name, email, phone, property_interest, budget_range,
                   preferred_location, enquiry_type, status, source)
values ('ZZProbe Buyer Full', 'probe@example.com', '919999999999',
        'Luxury Residential', '₹5 – 10 Cr', 'Delhi', 'buy', 'new', 'website');

insert into leads (full_name, email, phone, property_interest, budget_range,
                   preferred_location, enquiry_type, status, source)
values ('ZZProbe Buyer Bare', null, '919999999999',
        'Luxury Residential', null, null, 'buy', 'new', 'website');

select full_name, email, budget_range, enquiry_type
from leads
where full_name like 'ZZProbe%'
order by created_at desc;

delete from leads where full_name like 'ZZProbe%';
