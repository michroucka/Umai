import { devices, expect, test } from "@playwright/test";
import { createPairingCode, enterPairingCode, pairDevice } from "./helpers";

// The failed-attempt limit is global and in memory (10 per 15 min), so the specs stay well below it.
test("a wrong code is rejected and a valid one returns to the page that asked for pairing", async ({ page }) => {
    await page.goto("/recipes/new");
    await expect(page).toHaveURL("/pair?next=%2Frecipes%2Fnew");

    await enterPairingCode(page, "AAAA-AAAA");
    await expect(page.getByText("Kód je neplatný nebo už vypršel.")).toBeVisible();
    await expect(page.getByLabel("Párovací kód")).toHaveValue("");

    await enterPairingCode(page, createPairingCode());
    await expect(page).toHaveURL("/recipes/new");
    await expect(page.getByRole("button", { name: "Ručně" })).toBeVisible();
});

test("an admin pairs a new device from the settings and revokes it again", async ({ page, browser }, testInfo) => {
    await pairDevice(page, { isAdmin: true, deviceName: "Správcův telefon" });
    await page.goto("/settings/devices");
    await page.getByRole("button", { name: "Vytvořit" }).click();
    const codeBlock = page.getByRole("region", { name: "Párovací kód" });
    const code = await codeBlock.getByText(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/).textContent();

    const kitchenContext = await browser.newContext({
        ...devices["Pixel 7"],
        baseURL: testInfo.project.use.baseURL,
    });
    const kitchenPage = await kitchenContext.newPage();
    await kitchenPage.goto("/pair");
    await enterPairingCode(kitchenPage, code!, "Kuchyň");
    await expect(kitchenPage).toHaveURL("/");

    // The list refreshes by itself while a code is shown, and the used code goes away.
    await expect(page.getByText("Kuchyň")).toBeVisible({ timeout: 15_000 });
    await expect(codeBlock).toBeHidden();
    await page.getByRole("button", { name: "Zrušit spárování Kuchyň" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Zrušit spárování" }).click();
    await expect(page.getByRole("button", { name: "Zrušit spárování Kuchyň" })).toBeHidden();

    await kitchenPage.reload();
    await expect(kitchenPage).toHaveURL(/\/pair/);
    await kitchenContext.close();
});
