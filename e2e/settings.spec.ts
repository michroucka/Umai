import { expect, test } from "@playwright/test";
import { pairDevice } from "./helpers";

test("the settings button opens the settings hub, which leads to each subpage and back", async ({ page }) => {
    await pairDevice(page, { isAdmin: true });
    await page.goto("/");
    await page.getByRole("link", { name: "Nastavení" }).click();
    await expect(page).toHaveURL("/settings");
    await expect(page.getByRole("heading", { name: "Nastavení" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Upozornění" })).toBeVisible();

    for (const subpage of ["Sdílení do Umai", "Zařízení", "Záloha"]) {
        await page.getByRole("link", { name: new RegExp(`^${subpage}`) }).click();
        await expect(page.getByRole("heading", { name: subpage, level: 1 })).toBeVisible();
        await page.getByRole("link", { name: "Zpět" }).click();
        await expect(page).toHaveURL("/settings");
    }
});

test("a device that is not an admin sees no management links", async ({ page }) => {
    await pairDevice(page);
    await page.goto("/settings");
    await expect(page.getByRole("link", { name: /^Sdílení do Umai/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Zařízení/ })).toBeHidden();
    await expect(page.getByRole("link", { name: /^Záloha/ })).toBeHidden();
});
