import { expect, test } from "@playwright/test";
import { addIngredient, deleteOpenRecipe, pairDevice } from "./helpers";

test("edit a recipe's name, ingredient and step", async ({ page }) => {
    await pairDevice(page);
    await page.goto("/recipes/new");
    await page.getByRole("button", { name: "Ručně" }).click();
    await page.getByLabel("Název receptu").fill("Bramborová polévka");
    await addIngredient(page, 0, { name: "Brambory", amount: "500", unit: "g" });
    await page.locator('[name="steps.0.content"]').fill("Oloupej a nakrájej.");
    await page.getByRole("button", { name: "Uložit" }).click();
    await expect(page).toHaveURL("/");

    await page.getByText("Bramborová polévka").click();
    await page.getByRole("button", { name: "Další možnosti" }).click();
    await page.getByRole("menuitem", { name: "Upravit" }).click();
    await expect(page).toHaveURL(/\/recipes\/\d+\/edit$/);
    await expect(page.getByLabel("Název receptu")).toHaveValue("Bramborová polévka");

    await page.getByLabel("Název receptu").fill("Česneková polévka");
    await page.locator('[name="ingredients.0.amount"]').fill("800");
    await page.locator('[name="steps.0.content"]').fill("Oloupej, nakrájej a uvař.");
    await page.getByRole("button", { name: "Uložit" }).click();

    await expect(page).toHaveURL(/\/recipes\/\d+$/);
    await expect(page.getByRole("heading", { name: "Česneková polévka" })).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: "Brambory" })).toContainText("800 g");
    await expect(page.getByText("Oloupej, nakrájej a uvař.")).toBeVisible();

    await deleteOpenRecipe(page);
    await expect(page.getByText("Česneková polévka")).toBeHidden();
});
