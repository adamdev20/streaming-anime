CREATE TABLE `auth_attempts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`scope` text NOT NULL,
	`key` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `auth_attempts_scope_key_created_idx` ON `auth_attempts` (`scope`,`key`,`created_at`);--> statement-breakpoint
CREATE TABLE `custom_list_items` (
	`id` text PRIMARY KEY NOT NULL,
	`list_id` text NOT NULL,
	`anime_slug` text NOT NULL,
	`anime_title` text NOT NULL,
	`poster_url` text,
	`added_at` integer NOT NULL,
	FOREIGN KEY (`list_id`) REFERENCES `custom_lists`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `custom_list_items_list_anime_unique` ON `custom_list_items` (`list_id`,`anime_slug`);--> statement-breakpoint
CREATE INDEX `custom_list_items_list_idx` ON `custom_list_items` (`list_id`);--> statement-breakpoint
CREATE TABLE `custom_lists` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `custom_lists_user_idx` ON `custom_lists` (`user_id`);--> statement-breakpoint
CREATE TABLE `episode_comments` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`episode_slug` text NOT NULL,
	`content` text NOT NULL,
	`is_spoiler` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `episode_comments_episode_created_idx` ON `episode_comments` (`episode_slug`,`created_at`);--> statement-breakpoint
CREATE TABLE `episode_xp_claims` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`anime_slug` text NOT NULL,
	`episode_slug` text NOT NULL,
	`xp_earned` integer NOT NULL,
	`claimed_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `episode_xp_claims_user_episode_unique` ON `episode_xp_claims` (`user_id`,`episode_slug`);--> statement-breakpoint
CREATE INDEX `episode_xp_claims_user_anime_idx` ON `episode_xp_claims` (`user_id`,`anime_slug`);--> statement-breakpoint
CREATE TABLE `profiles` (
	`user_id` text PRIMARY KEY NOT NULL,
	`avatar_url` text NOT NULL,
	`xp` integer DEFAULT 0 NOT NULL,
	`weekly_xp` integer DEFAULT 0 NOT NULL,
	`weekly_xp_week` text,
	`level` integer DEFAULT 1 NOT NULL,
	`total_episodes_watched` integer DEFAULT 0 NOT NULL,
	`streak_days` integer DEFAULT 0 NOT NULL,
	`last_watched_date` text,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`ua` text,
	`ip` text,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `sessions_user_id_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `sessions_expires_at_idx` ON `sessions` (`expires_at`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`username` text NOT NULL,
	`password_hash` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `users_username_nocase` ON `users` (lower("username"));--> statement-breakpoint
CREATE TABLE `watch_history` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`anime_slug` text NOT NULL,
	`anime_title` text NOT NULL,
	`poster_url` text,
	`episode_slug` text NOT NULL,
	`episode_number` text NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `watch_history_user_anime_unique` ON `watch_history` (`user_id`,`anime_slug`);--> statement-breakpoint
CREATE INDEX `watch_history_user_updated_idx` ON `watch_history` (`user_id`,`updated_at`);--> statement-breakpoint
CREATE TABLE `watchlist` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`anime_slug` text NOT NULL,
	`anime_title` text NOT NULL,
	`poster_url` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `watchlist_user_anime_unique` ON `watchlist` (`user_id`,`anime_slug`);--> statement-breakpoint
CREATE INDEX `watchlist_user_created_idx` ON `watchlist` (`user_id`,`created_at`);