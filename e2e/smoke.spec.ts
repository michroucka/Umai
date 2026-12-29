import { expect, test } from "@playwright/test";
import { addIngredient, deleteOpenRecipe, pairDevice } from "./helpers";

test("pair, create a recipe, open it, change portions and delete it", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/pair$/);
    await pairDevice(page);

    await page.goto("/recipes/new");
    await page.getByRole("button", { name: "Ručně" }).click();
    await page.getByLabel("Název receptu").fill("Palačinky");
    const portions = page.getByRole("group", { name: "Počet porcí" });
    await portions.getByRole("button", { name: "Přidat porci" }).click();
    await portions.getByRole("button", { name: "Přidat porci" }).click();
    await addIngredient(page, 0, { name: "Mouka", amount: "500", unit: "g" });
    await addIngredient(page, 1, { name: "Mléko", amount: "250", unit: "ml" });
    await page.locator('[name="steps.0.content"]').fill("Smíchej {500 g} mouky s mlékem.");
    await page.getByRole("button", { name: "Uložit" }).click();

    await expect(page).toHaveURL("/");
    await page.getByText("Palačinky").click();
    await expect(page.getByRole("heading", { name: "Palačinky" })).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: "Mouka" })).toContainText("500 g");

    await page.getByRole("button", { name: "Přidat porci" }).click();
    await page.getByRole("button", { name: "Přidat porci" }).click();
    await expect(page.getByRole("status")).toHaveText("6 porcí");
    await expect(page.getByRole("listitem").filter({ hasText: "Mouka" })).toContainText("750 g");
    await expect(page.getByRole("listitem").filter({ hasText: "Mléko" })).toContainText("375 ml");
    await expect(page.getByText("Smíchej 750 g mouky s mlékem.")).toBeVisible();

    await deleteOpenRecipe(page);
    await expect(page.getByRole("heading", { name: "Žádné recepty" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Žádné recepty" })).toBeVisible();
});
