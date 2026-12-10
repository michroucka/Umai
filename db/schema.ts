import { sqliteTable, integer, text, real, index, uniqueIndex, primaryKey } from "drizzle-orm/sqlite-core";

export const recipes = sqliteTable(
    "recipes",
    {
        id: integer("id").primaryKey({ autoIncrement: true }),
        name: text("name").notNull(),
        date: text("date"),
        prepTime: integer("prep_time"),
        image: text("image"),
        portions: integer("portions").notNull(),
        favorite: integer("favorite", { mode: "boolean" }).notNull().default(false),
        sourceUrl: text("source_url"),
        needsReview: integer("needs_review", { mode: "boolean" }).notNull().default(false),
    },
    (table) => [index("recipes_source_url_idx").on(table.sourceUrl)],
);

export const ingredients = sqliteTable(
    "ingredients",
    {
        id: integer("id").primaryKey({ autoIncrement: true }),
        recipeId: integer("recipe_id")
            .notNull()
            .references(() => recipes.id, { onDelete: "cascade" }),
        name: text("name").notNull(),
        note: text("note"),
        amount: real("amount"),
        amountMax: real("amount_max"),
        unit: text("unit").notNull(),
    },
    (table) => [index("ingredients_recipe_id_idx").on(table.recipeId)],
);

export const steps = sqliteTable(
    "steps",
    {
        id: integer("id").primaryKey({ autoIncrement: true }),
        recipeId: integer("recipe_id")
            .notNull()
            .references(() => recipes.id, { onDelete: "cascade" }),
        stepOrder: integer("step_order").notNull(),
        content: text("content").notNull(),
    },
    (table) => [index("steps_recipe_id_idx").on(table.recipeId, table.stepOrder)],
);

export const devices = sqliteTable("devices", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    tokenHash: text("token_hash").unique().notNull(),
    isAdmin: integer("is_admin", { mode: "boolean" }).notNull().default(false),
    homeSort: text("home_sort", { enum: ["name", "newest", "cooked"] })
        .notNull()
        .default("name"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
        .notNull()
        .$defaultFn(() => new Date()),
    lastSeenAt: integer("last_seen_at", { mode: "timestamp_ms" })
        .notNull()
        .$defaultFn(() => new Date()),
});

export const pairingCodes = sqliteTable("pairing_codes", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    codeHash: text("code_hash").unique().notNull(),
    isAdmin: integer("is_admin", { mode: "boolean" }).notNull().default(false),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
});

export const pushSubscriptions = sqliteTable("push_subscriptions", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    deviceId: integer("device_id")
        .notNull()
        .references(() => devices.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").unique().notNull(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
        .notNull()
        .$defaultFn(() => new Date()),
});

export const timerPushes = sqliteTable(
    "timer_pushes",
    {
        id: integer("id").primaryKey({ autoIncrement: true }),
        deviceId: integer("device_id")
            .notNull()
            .references(() => devices.id, { onDelete: "cascade" }),
        timerId: integer("timer_id").notNull(),
        sendAt: integer("send_at", { mode: "timestamp_ms" }).notNull(),
        title: text("title").notNull(),
        body: text("body").notNull(),
        url: text("url").notNull(),
    },
    (table) => [uniqueIndex("timer_pushes_device_timer_idx").on(table.deviceId, table.timerId)],
);

export const tags = sqliteTable("tags", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    key: text("key").notNull().unique(),
});

export const recipeTags = sqliteTable(
    "recipe_tags",
    {
        recipeId: integer("recipe_id")
            .notNull()
            .references(() => recipes.id, { onDelete: "cascade" }),
        tagId: integer("tag_id")
            .notNull()
            .references(() => tags.id, { onDelete: "cascade" }),
    },
    // The primary key starts with recipe_id; tag_id gets its own index for the cascade and the unused-tag check.
    (table) => [
        primaryKey({ columns: [table.recipeId, table.tagId] }),
        index("recipe_tags_tag_id_idx").on(table.tagId),
    ],
);

export const cooks = sqliteTable(
    "cooks",
    {
        id: integer("id").primaryKey({ autoIncrement: true }),
        recipeId: integer("recipe_id")
            .notNull()
            .references(() => recipes.id, { onDelete: "cascade" }),
        cookedAt: text("cooked_at").notNull(),
        note: text("note"),
    },
    (table) => [index("cooks_recipe_id_idx").on(table.recipeId)],
);

export const shoppingRecipes = sqliteTable("shopping_recipes", {
    recipeId: integer("recipe_id")
        .primaryKey()
        .references(() => recipes.id, { onDelete: "cascade" }),
    portions: integer("portions").notNull(),
    addedAt: text("added_at").notNull(),
    // Ingredients left out because they were prepared; compared with the current prep ticks, since
    // the items alone cannot tell after "Smazat odškrtnuté" deleted the bought ones.
    skippedIngredientIds: text("skipped_ingredient_ids", { mode: "json" }).$type<number[]>().notNull().default([]),
});

export const shoppingItems = sqliteTable(
    "shopping_items",
    {
        id: integer("id").primaryKey({ autoIncrement: true }),
        recipeId: integer("recipe_id").references(() => shoppingRecipes.recipeId, { onDelete: "cascade" }),
        // Not a foreign key: a re-add replaces the items, and the old id only matters to carry ticks over.
        ingredientId: integer("ingredient_id"),
        name: text("name").notNull(),
        amount: real("amount"),
        amountMax: real("amount_max"),
        unit: text("unit"),
        checked: integer("checked", { mode: "boolean" }).notNull().default(false),
        createdAt: text("created_at").notNull(),
    },
    (table) => [index("shopping_items_recipe_id_idx").on(table.recipeId)],
);

export const shareTokens = sqliteTable("share_tokens", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    deviceId: integer("device_id")
        .notNull()
        .unique()
        .references(() => devices.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").unique().notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
        .notNull()
        .$defaultFn(() => new Date()),
    lastUsedAt: integer("last_used_at", { mode: "timestamp_ms" }),
});

export const SHARE_IMPORT_STATUSES = ["queued", "processing", "done", "failed"] as const;
export type ShareImportStatus = (typeof SHARE_IMPORT_STATUSES)[number];

export const shareImports = sqliteTable(
    "share_imports",
    {
        id: integer("id").primaryKey({ autoIncrement: true }),
        deviceId: integer("device_id")
            .notNull()
            .references(() => devices.id, { onDelete: "cascade" }),
        url: text("url").notNull(),
        sourceUrl: text("source_url").notNull(),
        status: text("status", { enum: SHARE_IMPORT_STATUSES }).notNull().default("queued"),
        attempts: integer("attempts").notNull().default(0),
        recipeId: integer("recipe_id").references(() => recipes.id, { onDelete: "set null" }),
        error: text("error"),
        createdAt: integer("created_at", { mode: "timestamp_ms" })
            .notNull()
            .$defaultFn(() => new Date()),
        finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
    },
    (table) => [index("share_imports_status_idx").on(table.status)],
);
