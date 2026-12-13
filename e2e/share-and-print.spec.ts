import { expect, test } from "@playwright/test";
import { addIngredient, deleteOpenRecipe, pairDevice } from "./helpers";

test("share a recipe as text and open its print sheet with the chosen portions", async ({ page }) => {
    await page.addInitScript(() => {
        const sharedTexts: string[] = [];
        Object.assign(window, { sharedTexts, printCalls: 0 });
        Object.defineProperty(navigator, "share", {
            configurable: true,
            value: async ({ text }: { text: string }) => {
                sharedTexts.push(text);
            },
        });
        window.print = () => {
            (window as unknown as { printCalls: number }).printCalls += 1;
        };
    });

    await pairDevice(page);
    await page.goto("/recipes/new");
    await page.getByRole("button", { name: "Ručně" }).click();
    await page.getByLabel("Název receptu").fill("Tiskové palačinky");
    await addIngredient(page, 0, { name: "Mouka", amount: "250", unit: "g" });
    await page.locator('[name="steps.0.content"]').fill("Smíchej {250 g} mouky s mlékem.");
    await page.getByRole("button", { name: "Uložit" }).click();
    await expect(page).toHaveURL("/");

    await page.getByText("Tiskové palačinky").click();
    await page.getByRole("button", { name: "Další možnosti" }).click();
    await page.getByRole("menuitem", { name: "Upravit" }).click();
    await page.getByLabel("Odkaz na zdroj").fill("https://example.com/palacinky");
    await page.getByRole("button", { name: "Uložit" }).click();
    await expect(page).toHaveURL(/\/recipes\/\d+$/);

    await page.getByRole("button", { name: "Přidat porci" }).click();
    await page.getByRole("button", { name: "Další možnosti" }).click();
    await page.getByRole("menuitem", { name: "Sdílet text" }).click();
    await expect
        .poll(() => page.evaluate(() => (window as unknown as { sharedTexts: string[] }).sharedTexts))
        .toEqual([
            [
                "*Tiskové palačinky* (3 porce)",
                "",
                "Suroviny:",
                "• 375 g Mouka",
                "",
                "Postup:",
                "1. Smíchej 375 g mouky s mlékem.",
                "",
                "Zdroj: https://example.com/palacinky",
            ].join("\n"),
        ]);

    await page.getByRole("button", { name: "Další možnosti" }).click();
    await page.getByRole("menuitem", { name: "Vytisknout" }).click();
    await expect(page).toHaveURL(/\/recipes\/\d+\/print\?portions=3$/);
    await expect(page.getByRole("heading", { name: "Tiskové palačinky" })).toBeVisible();
    await expect(page.getByText("3 porce")).toBeVisible();
    await expect(page.getByText("Smíchej 375 g mouky s mlékem.")).toBeVisible();
    await expect(page.getByRole("img", { name: "QR kód odkazu na zdroj example.com" })).toBeVisible();
    await expect(page.getByRole("img", { name: "Umai" })).toBeVisible();
    await expect.poll(() => page.evaluate(() => (window as unknown as { printCalls: number }).printCalls)).toBe(1);

    await page.getByRole("link", { name: "Zpět na recept" }).click();
    await expect(page).toHaveURL(/\/recipes\/\d+$/);
    await deleteOpenRecipe(page);
});
