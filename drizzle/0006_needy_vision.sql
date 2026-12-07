CREATE TABLE `cooks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`recipe_id` integer NOT NULL,
	`cooked_at` text NOT NULL,
	FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `cooks_recipe_id_idx` ON `cooks` (`recipe_id`);--> statement-breakpoint
ALTER TABLE `recipes` ADD `favorite` integer DEFAULT false NOT NULL;