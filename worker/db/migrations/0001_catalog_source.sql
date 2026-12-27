ALTER TABLE `custom_list_items` ADD `source` text DEFAULT 'anime' NOT NULL;--> statement-breakpoint
ALTER TABLE `watch_history` ADD `source` text DEFAULT 'anime' NOT NULL;--> statement-breakpoint
ALTER TABLE `watchlist` ADD `source` text DEFAULT 'anime' NOT NULL;--> statement-breakpoint
UPDATE `watchlist` SET `source` = 'donghua' WHERE `poster_url` LIKE '%donghive%';--> statement-breakpoint
UPDATE `watch_history` SET `source` = 'donghua' WHERE `poster_url` LIKE '%donghive%';--> statement-breakpoint
UPDATE `custom_list_items` SET `source` = 'donghua' WHERE `poster_url` LIKE '%donghive%';
