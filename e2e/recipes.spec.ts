import { expect, test } from "@playwright/test";
import { addIngredient, deleteOpenRecipe, pairDevice } from "./helpers";

test("edit a recipe's name, ingredient and step, keeping an amount range", async ({ page }) => {
    await pairDevice(page);
    await page.goto("/recipes/new");
    await page.getByRole("button", { name: "Ručně" }).click();
    await page.getByLabel("Název receptu").fill("Bramborová polévka");
    await addIngredient(page, 0, { name: "Brambory", amount: "500", unit: "g" });
    await addIngredient(page, 1, { name: "Stroužky česneku", amount: "10", amountMax: "12", unit: "ks" });
    await page.locator('[name="steps.0.content"]').fill("Oloupej a nakrájej.");
    await page.getByRole("button", { name: "Uložit" }).click();
    await expect(page).toHaveURL("/");

    await page.getByText("Bramborová polévka").click();
    await page.getByRole("button", { name: "Další možnosti" }).click();
    await page.getByRole("menuitem", { name: "Upravit" }).click();
    await expect(page).toHaveURL(/\/recipes\/\d+\/edit$/);
    await expect(page.getByLabel("Název receptu")).toHaveValue("Bramborová polévka");
    await expect(page.locator('[name="ingredients.1.amountMax"]')).toHaveValue("12");

    await page.getByLabel("Název receptu").fill("Česneková polévka");
    await page.locator('[name="ingredients.0.amount"]').fill("800");
    await page.locator('[name="steps.0.content"]').fill("Oloupej, nakrájej a uvař.");
    await page.getByRole("button", { name: "Přidat krok" }).click();
    await page.locator('[name="steps.1.content"]').fill("Rozpal troubu.");
    await page.getByRole("button", { name: "Posunout krok 2 nahoru" }).click();
    await expect(page.locator('[name="steps.0.content"]')).toHaveValue("Rozpal troubu.");
    await page.getByRole("button", { name: "Uložit" }).click();

    await expect(page).toHaveURL(/\/recipes\/\d+$/);
    await expect(page.getByRole("heading", { name: "Česneková polévka" })).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: "Brambory" })).toContainText("800 g");
    const steps = page.getByRole("listitem").filter({ hasText: /Rozpal troubu|Oloupej, nakrájej/ });
    await expect(steps).toHaveText([/Rozpal troubu/, /Oloupej, nakrájej a uvař/]);
    const garlic = page.getByRole("listitem").filter({ hasText: "Stroužky česneku" });
    await expect(garlic).toContainText("10–12 ks");

    await page.getByRole("button", { name: "Přidat porci" }).click();
    await page.getByRole("button", { name: "Přidat porci" }).click();
    await expect(page.getByRole("status")).toHaveText("4 porce");
    await expect(garlic).toContainText("20–24 ks");

    await deleteOpenRecipe(page);
    await expect(page.getByText("Česneková polévka")).toBeHidden();
});
