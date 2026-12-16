-- One-off clean-up: delete guessed prices left over from early test data.
-- The site already hides them. This removes them for good.
-- Check the count first:  SELECT COUNT(*) FROM pharmacy_prices WHERE source = 'estimated';
DELETE FROM pharmacy_prices WHERE source = 'estimated';
