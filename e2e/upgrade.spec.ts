import { expect, test } from "@playwright/test";
import { addIngredient, deleteOpenRecipe, pairDevice } from "./helpers";

test("review an AI upgrade and save it", async ({ page }) => {
    await pairDevice(page);
    await page.goto("/recipes/new");
    await page.getByRole("button", { name: "Ručně" }).click();
    await page.getByLabel("Název receptu").fill("Recept k vylepšení");
    await addIngredient(page, 0, { name: "Mouka", amount: "100", unit: "g" });
    await page.locator('[name="steps.0.content"]').fill("Udělej to.");
    await page.getByRole("button", { name: "Uložit" }).click();
    await expect(page).toHaveURL("/");

    await page.getByRole("link", { name: /Recept k vylepšení/ }).click();
    await expect(page).toHaveURL(/\/recipes\/\d+$/);
    const detailUrl = page.url();
    await page.getByRole("button", { name: "Další možnosti" }).click();
    await page.getByRole("menuitem", { name: "Vylepšit pomocí AI" }).click();

    await expect(page.getByText("Změněné kroky: 1/1")).toBeVisible();
    await expect(page.getByText("Přidejte")).toBeVisible();

    await page.getByRole("button", { name: "Uložit" }).click();
    await expect(page).toHaveURL(detailUrl);
    await expect(page.getByText("Udělej to. Přidejte 1 lžíci.")).toBeVisible();

    await deleteOpenRecipe(page);
});
