CREATE INDEX `ingredients_recipe_id_idx` ON `ingredients` (`recipe_id`);--> statement-breakpoint
CREATE INDEX `recipe_tags_tag_id_idx` ON `recipe_tags` (`tag_id`);--> statement-breakpoint
CREATE INDEX `shopping_items_recipe_id_idx` ON `shopping_items` (`recipe_id`);--> statement-breakpoint
CREATE INDEX `steps_recipe_id_idx` ON `steps` (`recipe_id`,`step_order`);