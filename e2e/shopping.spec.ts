import { expect, test } from "@playwright/test";
import { addIngredient, deleteOpenRecipe, pairDevice } from "./helpers";

test("add a recipe and an own item to the shopping list, tick them and clear them", async ({ page }) => {
    await pairDevice(page);
    await page.goto("/recipes/new");
    await page.getByRole("button", { name: "Ručně" }).click();
    await page.getByLabel("Název receptu").fill("Nákupní recept");
    await addIngredient(page, 0, { name: "Mouka", amount: "100", unit: "g" });
    await addIngredient(page, 1, { name: "Mléko", amount: "250", unit: "ml" });
    await page.locator('[name="steps.0.content"]').fill("Udělej to.");
    await page.getByRole("button", { name: "Uložit" }).click();
    await expect(page).toHaveURL("/");

    await page.getByRole("link", { name: /Nákupní recept/ }).click();
    await expect(page).toHaveURL(/\/recipes\/\d+$/);
    const recipeUrl = page.url();
    await page.getByRole("checkbox", { name: "Nachystáno: Mléko" }).click();
    await page.getByRole("button", { name: "Do nákupu" }).click();
    await expect(page.getByRole("button", { name: "V nákupu" })).toBeVisible();

    await page.goto("/shopping");
    const flourRow = page.getByRole("checkbox", { name: /Mouka/ });
    await expect(flourRow).toContainText("100 g");
    await expect(flourRow).toContainText("Nákupní recept");
    await expect(page.getByRole("checkbox", { name: /Mléko/ })).toBeHidden();

    await page.getByLabel("Přidat položku").fill("Mléko");
    await page.getByLabel("Přidat položku").press("Enter");
    const milkRow = page.getByRole("checkbox", { name: /Mléko/ });
    await expect(milkRow).toBeVisible();

    await flourRow.click();
    await expect(flourRow).toBeChecked();
    await milkRow.click();
    await expect(milkRow).toBeChecked();

    await page.getByRole("button", { name: "Smazat odškrtnuté" }).click();
    await expect(flourRow).toBeHidden();
    await expect(milkRow).toBeHidden();
    await expect(page.getByRole("heading", { name: "Seznam je prázdný" })).toBeVisible();

    await page.goto(recipeUrl);
    await expect(page.getByRole("button", { name: "Do nákupu" })).toBeVisible();
    await deleteOpenRecipe(page);
});
