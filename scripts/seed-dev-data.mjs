// Fills the local development database with sample recipes, so the UI can be tried without typing recipes in:
//
//   npm run seed
//   npm run seed -- --reset    (deletes all recipes first, devices and pairing stay)
//   npm run seed -- --clear    (only deletes all recipes, e.g. to try the empty state)
//
// Plain JavaScript like create-pairing-code.mjs, so it runs with plain node. It is not copied into the
// production image. Amounts in steps and notes use the scalable "{200 ml}" syntax from lib/utils.ts.

import { pathToFileURL } from "node:url";
import Database from "better-sqlite3";

const USAGE = "Použití: node scripts/seed-dev-data.mjs [--reset | --clear]";

/**
 * @typedef {{ name: string, amount: number | null, amountMax?: number, unit: string, note?: string }} SampleIngredient
 * @typedef {{ name: string, description: string | null, prepTime: number | null, portions: number,
 *             daysAgo: number, favorite?: boolean, cookedDaysAgo?: number[], noteOnLatestCook?: string, tags: string[],
 *             ingredients: SampleIngredient[], steps: string[] }} SampleRecipe
 */

/** @type {SampleRecipe[]} */
export const SAMPLE_RECIPES = [
    {
        name: "Tonkotsu ramen",
        description: "Krémový vývar z vepřových kostí, chašu bůček a marinované vejce. Na víkend, kdy je čas.",
        prepTime: 240,
        portions: 4,
        tags: ["Asie", "Polévka"],
        daysAgo: 2,
        ingredients: [
            { name: "vepřové kosti", amount: 1.5, unit: "kg" },
            { name: "vepřový bůček", amount: 600, unit: "g", note: "v kuse, bez kůže" },
            { name: "ramen nudle", amount: 400, unit: "g" },
            { name: "vejce", amount: 4, unit: "ks" },
            { name: "sójová omáčka", amount: 150, unit: "ml" },
            { name: "mirin", amount: 100, unit: "ml" },
            { name: "zázvor", amount: 30, unit: "g" },
            { name: "česnek", amount: 6, amountMax: 8, unit: "stroužků" },
            { name: "jarní cibulka", amount: 4, unit: "ks" },
        ],
        steps: [
            "Kosti zalij studenou vodou, přiveď k varu a 10 min povař. Vodu slij a kosti opláchni.",
            "Kosti zalij {3 l} čisté vody, přidej zázvor a {6}–{8 stroužků} česneku a vař zprudka asi 4 h, dokud vývar nezbělá.",
            "Bůček sroluj, svaž provázkem a duš v {150 ml} sójové omáčky s {100 ml} mirinu a trochou vody 2 h.",
            "Vejce vař 6 min 30 s, zchlaď v ledové vodě, oloupej a nech přes noc v marinádě z bůčku.",
            "Uvař nudle podle návodu, rozděl do misek, zalij vývarem a přidej plátky bůčku, půlky vajec a cibulku.",
        ],
    },
    {
        name: "Miso polévka s tofu",
        description: "Hotová za čtvrt hodiny. Miso nikdy nevař, jen rozmíchej.",
        prepTime: 15,
        portions: 2,
        tags: ["Asie", "Polévka", "Rychlovka", "Vegetariánské"],
        daysAgo: 5,
        ingredients: [
            { name: "dashi", amount: 600, unit: "ml", note: "nebo voda s instantním dashi" },
            { name: "světlé miso", amount: 2, unit: "lžíce" },
            { name: "tofu", amount: 150, unit: "g", note: "hedvábné" },
            { name: "sušená řasa wakame", amount: 1, unit: "lžička" },
            { name: "jarní cibulka", amount: 1, unit: "ks" },
        ],
        steps: [
            "Wakame namoč na 5 min do vody.",
            "Dashi ohřej těsně pod bod varu, přidej tofu nakrájené na kostičky a okapanou wakame.",
            "Stáhni z plotny, v naběračce rozmíchej {2 lžíce} misa s trochou vývaru a vlij zpět. Posyp cibulkou.",
        ],
    },
    {
        name: "Svíčková na smetaně",
        description: "Nedělní klasika. Maso je nejlepší přes noc v kořenové zelenině.",
        prepTime: 180,
        portions: 6,
        tags: ["Česká"],
        daysAgo: 12,
        favorite: true,
        ingredients: [
            { name: "hovězí zadní", amount: 1, unit: "kg" },
            { name: "mrkev", amount: 3, unit: "ks" },
            { name: "petržel", amount: 2, unit: "ks" },
            { name: "celer", amount: 0.25, unit: "ks" },
            { name: "cibule", amount: 2, unit: "ks" },
            { name: "slanina", amount: 100, unit: "g", note: "na prošpikování" },
            { name: "smetana ke šlehání", amount: 250, unit: "ml", note: "alespoň 31 %" },
            { name: "nové koření", amount: 5, unit: "kuliček" },
            { name: "bobkový list", amount: 3, unit: "ks" },
            { name: "citron", amount: 1, unit: "ks" },
            { name: "sůl", amount: null, unit: "" },
        ],
        steps: [
            "Maso prošpikuj slaninou, osol a ze všech stran opeč.",
            "Na tuku orestuj nakrájenou zeleninu a cibuli, přidej koření, maso a podlij {500 ml} vody.",
            "Duš přikryté v troubě na 160 °C asi 2,5 h, maso občas obrať.",
            "Maso vyndej, zeleninu rozmixuj, vmíchej {250 ml} smetany a dochuť citronem, cukrem a solí.",
        ],
    },
    {
        name: "Bramboráky",
        description: null,
        prepTime: 45,
        portions: 4,
        tags: ["Česká", "Vegetariánské"],
        daysAgo: 20,
        cookedDaysAgo: [14],
        ingredients: [
            { name: "brambory", amount: 1, unit: "kg", note: "moučné" },
            { name: "vejce", amount: 2, unit: "ks" },
            { name: "hladká mouka", amount: 4, unit: "lžíce" },
            { name: "česnek", amount: 4, unit: "stroužky" },
            { name: "majoránka", amount: 2, unit: "lžičky" },
            { name: "sádlo", amount: 100, unit: "g", note: "na smažení" },
            { name: "sůl", amount: null, unit: "" },
        ],
        steps: [
            "Brambory nastrouhej najemno a vymačkej z nich vodu.",
            "Přidej {2} vejce, {4 lžíce} mouky, prolisovaný česnek, majoránku a sůl a promíchej.",
            "Na rozpáleném sádle smaž tenké placky z obou stran dozlatova, asi 3 min z každé strany.",
        ],
    },
    {
        name: "Kuřecí curry s rýží",
        description: "Jemné kari s kokosovým mlékem, které zvládne i dítě.",
        prepTime: 40,
        portions: 4,
        tags: ["Asie"],
        daysAgo: 1,
        favorite: true,
        cookedDaysAgo: [1, 9],
        noteOnLatestCook: "Příště dát víc kari pasty a limetku až na konec.",
        ingredients: [
            { name: "kuřecí stehna", amount: 600, unit: "g", note: "vykostěná" },
            { name: "kokosové mléko", amount: 400, unit: "ml" },
            { name: "červená kari pasta", amount: 2, unit: "lžíce" },
            { name: "cibule", amount: 1, unit: "ks" },
            { name: "paprika", amount: 1, unit: "ks" },
            { name: "rýže basmati", amount: 300, unit: "g" },
            { name: "limetka", amount: 1, unit: "ks" },
            { name: "koriandr", amount: null, unit: "", note: "na ozdobu" },
        ],
        steps: [
            "Rýži propláchni a uvař v {450 ml} vody doměkka.",
            "Na oleji osmaž cibuli, přidej {2 lžíce} kari pasty a krátce opraž.",
            "Přidej maso na kostky, opeč, zalij {400 ml} kokosového mléka a duš 15 min.",
            "Přidej papriku, poduš ještě 5 min a dochuť limetkou. Podávej s rýží a koriandrem.",
        ],
    },
    {
        name: "Palačinky",
        description: "Na sladko i na slano.",
        prepTime: 30,
        portions: 4,
        tags: ["Rychlovka", "Vegetariánské"],
        daysAgo: 30,
        favorite: true,
        cookedDaysAgo: [3],
        ingredients: [
            { name: "hladká mouka", amount: 200, unit: "g" },
            { name: "mléko", amount: 500, unit: "ml" },
            { name: "vejce", amount: 2, unit: "ks" },
            { name: "špetka soli", amount: null, unit: "" },
            { name: "olej", amount: 2, unit: "lžíce", note: "do těsta a na pánev" },
        ],
        steps: [
            "Vyšlehej {500 ml} mléka s {2} vejci a solí, postupně vmíchej {200 g} mouky a olej.",
            "Těsto nech 15 min odpočinout.",
            "Na rozpálené pánvi peč tenké palačinky asi 1 min z každé strany.",
        ],
    },
    {
        name: "Spaghetti carbonara",
        description: "Bez smetany, jen žloutky, pecorino a guanciale.",
        prepTime: 25,
        portions: 2,
        tags: ["Rychlovka"],
        daysAgo: 8,
        cookedDaysAgo: [6],
        ingredients: [
            { name: "spaghetti", amount: 200, unit: "g" },
            { name: "guanciale", amount: 100, unit: "g", note: "nebo pancetta" },
            { name: "žloutky", amount: 3, unit: "ks" },
            { name: "pecorino romano", amount: 40, unit: "g" },
            { name: "černý pepř", amount: null, unit: "", note: "čerstvě mletý" },
        ],
        steps: [
            "Uvař těstoviny v osolené vodě al dente, asi 9 min. Schovej si hrnek vody z těstovin.",
            "Guanciale nakrájej na nudličky a opeč na pánvi do křupava.",
            "Vymíchej {3} žloutky s {40 g} pecorina a pepřem.",
            "Těstoviny přendej k masu, stáhni z plotny, vmíchej žloutky a vodou z těstovin udělej krémovou omáčku.",
        ],
    },
    {
        name: "Okonomiyaki",
        description: "Japonská zelná placka z Ósaky s majonézou a okonomi omáčkou.",
        prepTime: 35,
        portions: 2,
        tags: ["Asie"],
        daysAgo: 15,
        ingredients: [
            { name: "bílé zelí", amount: 300, unit: "g" },
            { name: "hladká mouka", amount: 100, unit: "g" },
            { name: "dashi", amount: 120, unit: "ml" },
            { name: "vejce", amount: 2, unit: "ks" },
            { name: "slanina", amount: 6, unit: "plátků" },
            { name: "okonomi omáčka", amount: 3, unit: "lžíce" },
            { name: "japonská majonéza", amount: 2, unit: "lžíce" },
            { name: "katsuobushi", amount: null, unit: "", note: "na posypání" },
        ],
        steps: [
            "Zelí nakrájej na jemné nudličky.",
            "Smíchej {100 g} mouky, {120 ml} dashi a {2} vejce, vmíchej zelí.",
            "Na pánvi vytvoř placku, navrch dej slaninu a peč přikryté 5 min, pak obrať a peč dalších 5 min.",
            "Potři omáčkou a majonézou a posyp katsuobushi.",
        ],
    },
    {
        name: "Banánový chlebíček",
        description: "Na přezrálé banány, co nikdo nechce.",
        prepTime: 70,
        portions: 10,
        tags: ["Pečení", "Vegetariánské"],
        daysAgo: 45,
        ingredients: [
            { name: "přezrálé banány", amount: 3, unit: "ks" },
            { name: "hladká mouka", amount: 250, unit: "g" },
            { name: "máslo", amount: 80, unit: "g", note: "rozpuštěné" },
            { name: "třtinový cukr", amount: 120, unit: "g" },
            { name: "vejce", amount: 1, unit: "ks" },
            { name: "jedlá soda", amount: 1, unit: "lžička" },
            { name: "vlašské ořechy", amount: 50, unit: "g", note: "volitelně" },
        ],
        steps: [
            "Troubu předehřej na 175 °C a formu vyskládej pečicím papírem.",
            "Banány rozmačkej vidličkou, vmíchej {80 g} másla, {120 g} cukru a vejce.",
            "Přidej {250 g} mouky se sodou a ořechy a jen krátce promíchej.",
            "Peč 55 min, dokud špejle nevyjde čistá.",
        ],
    },
    {
        name: "Hummus",
        description: null,
        prepTime: null,
        portions: 4,
        tags: ["Rychlovka", "Vegetariánské"],
        daysAgo: 60,
        ingredients: [
            { name: "cizrna", amount: 400, unit: "g", note: "z konzervy, okapaná" },
            { name: "tahini", amount: 3, unit: "lžíce" },
            { name: "citron", amount: 1, unit: "ks" },
            { name: "česnek", amount: 1, unit: "stroužek" },
            { name: "olivový olej", amount: 3, unit: "lžíce" },
            { name: "kmín", amount: 0.5, unit: "lžičky" },
        ],
        steps: [
            "Všechno rozmixuj dohladka, podle potřeby přilij trochu ledové vody.",
            "Dochuť solí a citronem a pokapej olejem.",
        ],
    },
    {
        name: "Pečená dýně s kozím sýrem, granátovým jablkem a praženými dýňovými semínky",
        description: "Podzimní salát. Dlouhý název na zkoušku, jak se zalamují karty.",
        prepTime: 50,
        portions: 3,
        tags: ["Vegetariánské"],
        daysAgo: 3,
        ingredients: [
            { name: "dýně hokkaido", amount: 1, unit: "ks" },
            { name: "kozí sýr", amount: 150, unit: "g" },
            { name: "granátové jablko", amount: 0.5, unit: "ks" },
            { name: "dýňová semínka", amount: 40, unit: "g" },
            { name: "polníček", amount: 100, unit: "g" },
            { name: "javorový sirup", amount: 1, unit: "lžíce" },
        ],
        steps: [
            "Dýni nakrájej na měsíčky, pokapej olejem a peč 30 min na 200 °C.",
            "Semínka nasucho opraž na pánvi.",
            "Na polníček rozlož dýni, nadrob sýr, posyp semínky a zrníčky granátového jablka a pokapej sirupem.",
        ],
    },
];

const OWN_SHOPPING_ITEMS = ["Mléko", "Pečivo"];

const KNOWN_ARGS = ["--reset", "--clear"];

/**
 * @param {string[]} args command line arguments without the node binary and the script path
 * @returns {{ reset: boolean, clear: boolean }}
 */
export function parseOptions(args) {
    const unknown = args.filter((arg) => !KNOWN_ARGS.includes(arg));
    if (unknown.length > 0) {
        throw new Error(`Neznámý argument: ${unknown.join(" ")}\n${USAGE}`);
    }
    const options = { reset: args.includes("--reset"), clear: args.includes("--clear") };
    if (options.reset && options.clear) {
        throw new Error(`--reset a --clear nejdou použít zároveň.\n${USAGE}`);
    }
    return options;
}

// Same rule as tagKey in lib/recipes/tag-names.ts; this script cannot import TypeScript.
function tagKey(name) {
    return name
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/\p{Mark}/gu, "");
}

/**
 * Deletes every recipe and tag; ingredients, steps, tag links, cooks and the recipe rows of the shopping list go with
 * the recipes (ON DELETE CASCADE). The shopping list's own items are deleted explicitly.
 * Devices stay.
 *
 * @param {import("better-sqlite3").Database} sqlite
 * @returns {number} how many recipes were deleted
 */
export function clearRecipes(sqlite) {
    const deletedCount = sqlite.prepare("DELETE FROM recipes").run().changes;
    sqlite.prepare("DELETE FROM shopping_items").run();
    sqlite.prepare("DELETE FROM tags").run();
    return deletedCount;
}

function daysBefore(now, days) {
    return new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();
}

/**
 * Inserts the sample recipes. Refuses when recipes already exist unless `reset` is set, so a second run
 * does not create duplicates and recipes typed in by hand are not deleted by accident.
 *
 * @param {import("better-sqlite3").Database} sqlite
 * @param {{ reset?: boolean, now?: Date }} options
 * @returns {{ recipeCount: number, deletedCount: number }}
 */
export function seedDevData(sqlite, { reset = false, now = new Date() } = {}) {
    const existingCount = sqlite.prepare("SELECT COUNT(*) AS count FROM recipes").get().count;
    if (existingCount > 0 && !reset) {
        throw new Error(`V databázi už je ${existingCount} receptů. Spusť s --reset, pokud je chceš smazat.`);
    }

    const insertRecipe = sqlite.prepare(
        "INSERT INTO recipes (name, description, date, prep_time, image, portions, favorite) VALUES (?, ?, ?, ?, NULL, ?, ?)",
    );
    const insertCook = sqlite.prepare("INSERT INTO cooks (recipe_id, cooked_at, note) VALUES (?, ?, ?)");
    const insertIngredient = sqlite.prepare(
        "INSERT INTO ingredients (recipe_id, name, note, amount, amount_max, unit) VALUES (?, ?, ?, ?, ?, ?)",
    );
    const insertShoppingRecipe = sqlite.prepare(
        "INSERT INTO shopping_recipes (recipe_id, portions, added_at) VALUES (?, ?, ?)",
    );
    const insertShoppingItem = sqlite.prepare(
        "INSERT INTO shopping_items (recipe_id, ingredient_id, name, amount, amount_max, unit, checked, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)",
    );
    const insertStep = sqlite.prepare("INSERT INTO steps (recipe_id, step_order, content) VALUES (?, ?, ?)");

    const insertTag = sqlite.prepare("INSERT INTO tags (name, key) VALUES (?, ?) ON CONFLICT (key) DO NOTHING");
    const findTagId = sqlite.prepare("SELECT id FROM tags WHERE key = ?");
    const linkTag = sqlite.prepare("INSERT INTO recipe_tags (recipe_id, tag_id) VALUES (?, ?)");

    const seed = sqlite.transaction(() => {
        const deletedCount = reset ? clearRecipes(sqlite) : 0;

        for (const recipe of SAMPLE_RECIPES) {
            const date = daysBefore(now, recipe.daysAgo);
            const { lastInsertRowid: recipeId } = insertRecipe.run(
                recipe.name,
                recipe.description,
                date,
                recipe.prepTime,
                recipe.portions,
                recipe.favorite ? 1 : 0,
            );
            const cookedDaysAgoList = recipe.cookedDaysAgo ?? [];
            const latestCookedDaysAgo = Math.min(...cookedDaysAgoList);
            for (const cookedDaysAgo of cookedDaysAgoList) {
                const note = cookedDaysAgo === latestCookedDaysAgo ? (recipe.noteOnLatestCook ?? null) : null;
                insertCook.run(recipeId, daysBefore(now, cookedDaysAgo), note);
            }
            const isOnShoppingList = recipe === SAMPLE_RECIPES[0];
            if (isOnShoppingList) {
                insertShoppingRecipe.run(recipeId, recipe.portions, now.toISOString());
            }
            for (const ingredient of recipe.ingredients) {
                const { lastInsertRowid: ingredientId } = insertIngredient.run(
                    recipeId,
                    ingredient.name,
                    ingredient.note ?? null,
                    ingredient.amount,
                    ingredient.amountMax ?? null,
                    ingredient.unit,
                );
                if (isOnShoppingList) {
                    insertShoppingItem.run(
                        recipeId,
                        ingredientId,
                        ingredient.name,
                        ingredient.amount,
                        ingredient.amountMax ?? null,
                        ingredient.unit,
                        now.toISOString(),
                    );
                }
            }
            recipe.steps.forEach((content, index) => insertStep.run(recipeId, index, content));
            for (const tagName of recipe.tags) {
                const key = tagKey(tagName);
                insertTag.run(tagName, key);
                linkTag.run(recipeId, findTagId.get(key).id);
            }
        }

        for (const ownItemName of OWN_SHOPPING_ITEMS) {
            insertShoppingItem.run(null, null, ownItemName, null, null, null, now.toISOString());
        }

        return { recipeCount: SAMPLE_RECIPES.length, deletedCount };
    });

    return seed();
}

function main() {
    const { reset, clear } = parseOptions(process.argv.slice(2));
    const sqlite = new Database(process.env.DATABASE_PATH ?? "umai.db", { fileMustExist: true });
    sqlite.pragma("foreign_keys = ON");

    try {
        if (clear) {
            console.log(`Smazáno receptů: ${clearRecipes(sqlite)}`);
            return;
        }
        const { recipeCount, deletedCount } = seedDevData(sqlite, { reset });
        if (deletedCount > 0) {
            console.log(`Smazáno receptů: ${deletedCount}`);
        }
        console.log(`Přidáno ukázkových receptů: ${recipeCount}`);
    } finally {
        sqlite.close();
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    try {
        main();
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (message.includes("unable to open database file")) {
            console.error(`Databáze ${process.env.DATABASE_PATH ?? "umai.db"} neexistuje. Zkontroluj DATABASE_PATH.`);
        } else if (message.includes("no such table")) {
            console.error("Databáze ještě není připravená. Spusť nejdřív aplikaci, ať proběhnou migrace.");
        } else {
            console.error(message);
        }
        process.exitCode = 1;
    }
}
