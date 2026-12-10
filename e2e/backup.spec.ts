import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { addIngredient, deleteOpenRecipe, pairDevice } from "./helpers";

test("download a backup, restore it after deleting the recipe, and skip it on a second restore", async ({ page }) => {
    await pairDevice(page, { isAdmin: true });
    await page.goto("/recipes/new");
    await page.getByRole("button", { name: "Ručně" }).click();
    await page.getByLabel("Název receptu").fill("Zálohovaný guláš");
    await addIngredient(page, 0, { name: "Hovězí", amount: "600", unit: "g" });
    await page.locator('[name="steps.0.content"]').fill("Dus do měkka.");
    await page.getByRole("button", { name: "Uložit" }).click();
    await expect(page).toHaveURL("/");

    await page.goto("/settings/backup");
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("link", { name: "Stáhnout zálohu" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^umai-zaloha-\d{4}-\d{2}-\d{2}\.json$/);
    const backupPath = await download.path();
    expect(await readFile(backupPath, "utf8")).toContain("Zálohovaný guláš");

    await page.goto("/");
    await page.getByText("Zálohovaný guláš").click();
    await deleteOpenRecipe(page);
    await expect(page.getByText("Zálohovaný guláš")).toBeHidden();

    await page.goto("/settings/backup");
    await page.getByLabel("Soubor se zálohou").setInputFiles(backupPath);
    await page.getByRole("button", { name: "Obnovit ze zálohy" }).click();
    await expect(page.getByText("Přidáno 1, přeskočeno 0.")).toBeVisible();

    await page.goto("/");
    await expect(page.getByText("Zálohovaný guláš")).toBeVisible();

    await page.goto("/settings/backup");
    await page.getByLabel("Soubor se zálohou").setInputFiles(backupPath);
    await page.getByRole("button", { name: "Obnovit ze zálohy" }).click();
    await expect(page.getByText("Přidáno 0, přeskočeno 1.")).toBeVisible();

    await page.goto("/");
    await page.getByText("Zálohovaný guláš").click();
    await deleteOpenRecipe(page);
});
