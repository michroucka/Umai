CREATE TABLE `shopping_items` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`recipe_id` integer,
	`ingredient_id` integer,
	`name` text NOT NULL,
	`amount` real,
	`unit` text,
	`checked` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`recipe_id`) REFERENCES `shopping_recipes`(`recipe_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `shopping_recipes` (
	`recipe_id` integer PRIMARY KEY NOT NULL,
	`portions` integer NOT NULL,
	`added_at` text NOT NULL,
	FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`id`) ON UPDATE no action ON DELETE cascade
);
