import { expect, test } from "@playwright/test";
import { addIngredient, deleteOpenRecipe, pairDevice } from "./helpers";

test("pick a recipe at random and open it", async ({ page }) => {
    await pairDevice(page);
    await page.goto("/recipes/new");
    await page.getByRole("button", { name: "Ručně" }).click();
    await page.getByLabel("Název receptu").fill("Náhodný recept");
    await addIngredient(page, 0, { name: "Mouka", amount: "100", unit: "g" });
    await page.locator('[name="steps.0.content"]').fill("Udělej to.");
    await page.getByRole("button", { name: "Uložit" }).click();
    await expect(page).toHaveURL("/");

    await page.getByRole("searchbox").fill("Náhodný");
    await page.getByRole("button", { name: /Náhodný recept/ }).click();
    const dialog = page.getByRole("dialog", { name: "Náhodný recept" });
    await expect(dialog.getByText("1 recept ve hře")).toBeVisible();

    await dialog.getByRole("link", { name: "Otevřít" }).click();
    await expect(page).toHaveURL(/\/recipes\/\d+$/);
    await expect(page.getByRole("heading", { name: "Náhodný recept" })).toBeVisible();
    await deleteOpenRecipe(page);
});
