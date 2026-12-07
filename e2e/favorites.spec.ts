import { expect, test } from "@playwright/test";
import { addIngredient, deleteOpenRecipe, pairDevice } from "./helpers";

test("favorite a recipe, filter favorites, cook it and find it under recently cooked", async ({ page }) => {
    await pairDevice(page);
    await page.goto("/recipes/new");
    await page.getByRole("button", { name: "Ručně" }).click();
    await page.getByLabel("Název receptu").fill("Oblíbený recept");
    await addIngredient(page, 0, { name: "Mouka", amount: "100", unit: "g" });
    await page.locator('[name="steps.0.content"]').fill("Udělej to.");
    await page.getByRole("button", { name: "Uložit" }).click();
    await expect(page).toHaveURL("/");

    await page.getByRole("link", { name: /Oblíbený recept/ }).click();
    // The home card has its own heart, so wait for the detail before looking for one.
    await expect(page).toHaveURL(/\/recipes\/\d+$/);
    await page.getByRole("button", { name: "Přidat do oblíbených" }).click();
    await expect(page.getByRole("button", { name: "Odebrat z oblíbených" })).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("link", { name: "Zpět" }).click();
    await expect(page).toHaveURL("/");
    const filter = page.getByRole("group", { name: "Filtr štítků" });
    await filter.getByRole("button", { name: "Oblíbené" }).click();
    await expect(page).toHaveURL(/\?fav=1/);
    await expect(page.getByRole("link", { name: /Oblíbený recept/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "Odebrat z oblíbených" })).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("link", { name: /Oblíbený recept/ }).click();
    await expect(page).toHaveURL(/\/recipes\/\d+$/);
    await page.getByRole("button", { name: "Vařit" }).click();
    await page.getByRole("button", { name: "Hotovo" }).click();
    await expect(page.getByRole("heading", { name: "Dobrou chuť!" })).toBeVisible();
    await page.getByRole("button", { name: "Zpět na recept" }).click();
    await expect(page.getByText("Naposledy vařeno dnes")).toBeVisible();

    await page.goto("/");
    const recentlyCooked = page.getByRole("region", { name: "Naposledy vařené" });
    await expect(recentlyCooked.getByRole("link", { name: /Oblíbený recept/ })).toBeVisible();

    await recentlyCooked.getByRole("link", { name: /Oblíbený recept/ }).click();
    await expect(page).toHaveURL(/\/recipes\/\d+$/);
    await deleteOpenRecipe(page);
    await expect(page.getByRole("region", { name: "Naposledy vařené" })).toBeHidden();
});
