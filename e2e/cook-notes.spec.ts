import { expect, test } from "@playwright/test";
import { addIngredient, deleteOpenRecipe, pairDevice } from "./helpers";

test("write a note on the done screen, see it in the detail and delete it", async ({ page }) => {
    await pairDevice(page);
    await page.goto("/recipes/new");
    await page.getByRole("button", { name: "Ručně" }).click();
    await page.getByLabel("Název receptu").fill("Recept s poznámkou");
    await addIngredient(page, 0, { name: "Mouka", amount: "100", unit: "g" });
    await page.locator('[name="steps.0.content"]').fill("Udělej to.");
    await page.getByRole("button", { name: "Uložit" }).click();
    await expect(page).toHaveURL("/");

    await page.getByRole("link", { name: /Recept s poznámkou/ }).click();
    await expect(page).toHaveURL(/\/recipes\/\d+$/);
    await page.getByRole("button", { name: "Vařit" }).click();
    await page.getByRole("button", { name: "Hotovo" }).click();
    await expect(page.getByRole("heading", { name: "Dobrou chuť!" })).toBeVisible();

    await page.getByLabel("Poznámka na příště").fill("Příště méně soli");
    await page.getByRole("button", { name: "Uložit poznámku" }).click();
    await expect(page.getByText("Poznámka uložena")).toBeVisible();
    await page.getByRole("button", { name: "Zpět na recept" }).click();

    const notes = page.locator("section").filter({ has: page.getByRole("heading", { name: "Poznámky na příště" }) });
    await expect(notes.getByText("Příště méně soli")).toBeVisible();

    await notes.getByRole("button", { name: "Smazat poznámku" }).click();
    await expect(page.getByText("Příště méně soli")).toBeHidden();
    await expect(page.getByText("Naposledy vařeno dnes")).toBeVisible();

    await deleteOpenRecipe(page);
});
