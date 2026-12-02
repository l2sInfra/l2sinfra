-- ============================================================================
-- 0010 — Move the office address to M3M Cornerwalk, Sector 74
-- ============================================================================
--
-- The office moved. Previous address (set by 0006, aligned to the Google
-- Business Profile of the time):
--
--   Banni City Center, Sector-63A, Sector 63, Gurugram, Haryana 122101, India
--
-- New address, as supplied by the founder:
--
--   R5-UGF-13, M3M Cornerwalk, Sector 74, Gurgaon, Haryana 122004, India
--
-- This row OVERRIDES the OFFICE_ADDRESS constant in src/lib/site-contact.ts at
-- runtime, so the code change alone would not move the address on the live
-- site. Both are updated in the same commit, together with the JSON-LD
-- PostalAddress in index.html, which is static markup and can import neither.
--
-- Takes effect immediately, no deploy needed.
--
-- ---------------------------------------------------------------------------
-- TWO THINGS TO SETTLE OUTSIDE THIS MIGRATION
-- ---------------------------------------------------------------------------
--
-- 1. Google Business Profile. Local pack ranking depends on the site, the GBP
--    and third-party citations agreeing, and a near-match is a failed match.
--    0006 existed only because they had drifted apart. At the time of writing
--    it is NOT confirmed that the GBP has been updated to M3M Cornerwalk — if
--    it has not, this change creates the mismatch rather than closing it.
--    Update the GBP to this string character for character.
--
-- 2. HARERA. Condition XI of certificate RC/HARERA/GGM/1946/1541/2022/314
--    voids the registration if the agent's business address changes without
--    notifying the Authority. The certificate is registered against a third
--    address entirely (Shop No. 66, UGF, Vypar Kendra, Sushant Lok-1,
--    Gurugram 122009 — see the note at the foot of 0006). That number is
--    displayed in the site footer and on every property page, so it needs to
--    stay valid. Notify the Authority of the move.
-- ============================================================================

-- Before.
select key, value from site_settings where key = 'office_address';

update site_settings
set value = 'R5-UGF-13, M3M Cornerwalk, Sector 74, Gurgaon, Haryana 122004, India'
where key = 'office_address';

-- After. Expect exactly one row, carrying the new address.
select key, value from site_settings where key = 'office_address';
