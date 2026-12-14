-- Homepage on/off switch for promotions.
--
-- is_active        = shown on the /promotions page.
-- show_on_homepage = also shown in the homepage promotion slider
--                    (only when is_active is 1).
-- Existing promotions default to 1, so the homepage looks exactly as
-- before until staff switch one off in admin -> Promotions.
--
-- Apply:    run against the target database (no USE statement; select
--           the database in your client first). Run once.
-- Rollback: ALTER TABLE promotions DROP COLUMN show_on_homepage;
--           Every active promotion then shows on the homepage again.
--           The backend treats a missing column as "show everything".
-- Verify:   see the queries at the end of this file.

ALTER TABLE promotions
  ADD COLUMN show_on_homepage TINYINT(1) NOT NULL DEFAULT 1 AFTER is_active;

-- Verification:
-- SHOW COLUMNS FROM promotions LIKE 'show_on_homepage';
-- SELECT id, title, is_active, show_on_homepage FROM promotions ORDER BY sort_order, id;
