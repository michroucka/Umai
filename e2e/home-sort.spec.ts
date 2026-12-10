import { expect, test, type Page } from "@playwright/test";
import { addIngredient, deleteOpenRecipe, pairDevice } from "./helpers";

async function createRecipe(page: Page, name: string) {
    await page.goto("/recipes/new");
    await page.getByRole("button", { name: "Ručně" }).click();
    await page.getByLabel("Název receptu").fill(name);
    await addIngredient(page, 0, { name: "Mouka", amount: "100", unit: "g" });
    await page.locator('[name="steps.0.content"]').fill("Udělej to.");
    await page.getByRole("button", { name: "Uložit" }).click();
    await expect(page).toHaveURL("/");
}

function cardNames(page: Page) {
    return page.getByRole("heading", { level: 3 }).allTextContents();
}

test("the home sort is remembered for the device", async ({ page }) => {
    await pairDevice(page);
    await createRecipe(page, "Aaa starší");
    await createRecipe(page, "Zzz novější");
    await expect.poll(() => cardNames(page)).toEqual(["Aaa starší", "Zzz novější"]);

    await page.getByRole("button", { name: "Řazení: Podle názvu" }).click();
    await page.getByRole("menuitemradio", { name: "Nejnovější" }).click();
    await expect.poll(() => cardNames(page)).toEqual(["Zzz novější", "Aaa starší"]);

    await page.getByRole("link", { name: /Aaa starší/ }).click();
    await expect(page).toHaveURL(/\/recipes\/\d+$/);
    await page.getByRole("link", { name: "Zpět" }).click();
    await expect(page.getByRole("button", { name: "Řazení: Nejnovější" })).toBeVisible();
    await expect.poll(() => cardNames(page)).toEqual(["Zzz novější", "Aaa starší"]);

    await page.reload();
    await expect(page.getByRole("button", { name: "Řazení: Nejnovější" })).toBeVisible();
    await expect.poll(() => cardNames(page)).toEqual(["Zzz novější", "Aaa starší"]);

    for (const name of ["Aaa starší", "Zzz novější"]) {
        await page.getByRole("link", { name: new RegExp(name) }).click();
        await expect(page).toHaveURL(/\/recipes\/\d+$/);
        await deleteOpenRecipe(page);
    }
});
