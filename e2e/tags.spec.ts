import { expect, test } from "@playwright/test";
import { addIngredient, deleteOpenRecipe, pairDevice } from "./helpers";

test("tag a recipe, filter the home page by the tag and lose the chip with the recipe", async ({ page }) => {
    await pairDevice(page);
    await page.goto("/recipes/new");
    await page.getByRole("button", { name: "Ručně" }).click();
    await page.getByLabel("Název receptu").fill("Štítkovaný recept");
    await page.getByLabel("Přidat štítek").fill("Testovací");
    await page.getByLabel("Přidat štítek").press("Enter");
    await expect(page.getByRole("button", { name: "Odebrat štítek Testovací" })).toBeVisible();
    await addIngredient(page, 0, { name: "Mouka", amount: "100", unit: "g" });
    await page.locator('[name="steps.0.content"]').fill("Udělej to.");
    await page.getByRole("button", { name: "Uložit" }).click();
    await expect(page).toHaveURL("/");

    const filter = page.getByRole("group", { name: "Filtr štítků" });
    await filter.getByRole("button", { name: "Testovací" }).click();
    await expect(page).toHaveURL(/\?tag=Testovac/);
    await expect(filter.getByRole("button", { name: "Testovací" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("Štítkovaný recept")).toBeVisible();

    await page.getByText("Štítkovaný recept").click();
    await expect(page.getByRole("list", { name: "Štítky" })).toContainText("Testovací");

    await page.getByRole("link", { name: "Zpět" }).click();
    await expect(page).toHaveURL(/\/\?tag=Testovac/);
    await expect(filter.getByRole("button", { name: "Testovací" })).toHaveAttribute("aria-pressed", "true");

    await page.getByText("Štítkovaný recept").click();
    await expect(page.getByRole("list", { name: "Štítky" })).toContainText("Testovací");

    await deleteOpenRecipe(page);
    await expect(page.getByRole("group", { name: "Filtr štítků" })).toBeHidden();
});
