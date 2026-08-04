-- ============================================================================
-- 0009 — Clear the leads table
-- ============================================================================
--
-- Every row currently in `leads` is test data: submissions from building the
-- site, plus the rows my own diagnosis inserted while reproducing the RLS
-- failures (ZZTest, ZZProbe, ZZCheck, Test, Test Seller, Test Buyer).
--
-- This is irreversible and there is no soft-delete on this table. Run STEP 1
-- and download the CSV before running STEP 2 — Supabase's free tier has no
-- point-in-time restore, so the export is the only copy.
--
-- Some rows carry real-looking names, addresses and phone numbers
-- (Cathy Smith, Siddhant Yadav, Lokesh Rao). If any of those are genuine
-- enquiries, the export is what lets you get them back.
-- ============================================================================


-- ── STEP 1 · look at what is there, then export ─────────────────────────────
-- Run this on its own. Use the "Download CSV" button on the results panel
-- and keep the file somewhere safe before going any further.
select id, created_at, full_name, email, phone, enquiry_type,
       property_interest, budget_range, preferred_location, message,
       status, source, notes
from leads
order by created_at desc;

-- How many rows are about to go:
select count(*) as rows_to_delete from leads;


-- ── STEP 2 · delete ─────────────────────────────────────────────────────────
-- Only run this once the CSV is saved.
delete from leads;


-- ── STEP 3 · confirm ────────────────────────────────────────────────────────
select count(*) as remaining from leads;   -- expect 0

-- ============================================================================
-- The table, its policies and the enquiry_type column are all untouched — only
-- the rows are removed. The next real enquiry inserts normally.
--
-- Worth doing straight after: submit one buyer enquiry and one seller enquiry
-- so the first rows in a clean table are known-good, and you can see both
-- types appearing correctly in the CRM.
-- ============================================================================
