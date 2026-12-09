import { execFileSync } from "node:child_process";
import { expect, type Page } from "@playwright/test";
import { E2E_DATABASE_PATH } from "../playwright.config";

export function createPairingCode({ isAdmin = false } = {}) {
    const output = execFileSync("node", ["scripts/create-pairing-code.mjs", ...(isAdmin ? ["--admin"] : [])], {
        env: { ...process.env, DATABASE_PATH: E2E_DATABASE_PATH },
    }).toString();
    const code = output.match(/[A-Z0-9]{4}-[A-Z0-9]{4}/)?.[0];
    if (!code) throw new Error(`No pairing code in: ${output}`);
    return code;
}

// Expects the page to be on /pair; the code input submits the form once all 8 characters are in.
export async function enterPairingCode(page: Page, code: string, deviceName?: string) {
    if (deviceName) await page.getByLabel("Název zařízení").fill(deviceName);
    await page.getByLabel("Párovací kód").fill(code.replace("-", ""));
}

export async function pairDevice(
    page: Page,
    { isAdmin = false, deviceName }: { isAdmin?: boolean; deviceName?: string } = {},
) {
    await page.goto("/pair");
    await enterPairingCode(page, createPairingCode({ isAdmin }), deviceName);
    await expect(page).toHaveURL("/");
}

export async function addIngredient(
    page: Page,
    index: number,
    ingredient: { name: string; amount: string; amountMax?: string; unit: string },
) {
    // Typing into the last, empty row adds a new empty row below it.
    await page.locator(`[name="ingredients.${index}.name"]`).fill(ingredient.name);
    await page.locator(`[name="ingredients.${index}.amount"]`).fill(ingredient.amount);
    if (ingredient.amountMax) {
        await page.locator(`[name="ingredients.${index}.amountMax"]`).fill(ingredient.amountMax);
    }
    await page.getByRole("combobox", { name: "Jednotka" }).nth(index).fill(ingredient.unit);
    await page.getByRole("option", { name: ingredient.unit, exact: true }).click();
}

// The specs share one database and smoke.spec.ts expects it empty, so every spec deletes what it creates.
export async function deleteOpenRecipe(page: Page) {
    await page.getByRole("button", { name: "Další možnosti" }).click();
    await page.getByRole("menuitem", { name: "Smazat" }).click();
    await page.getByRole("dialog", { name: "Smazat recept" }).getByRole("link", { name: "Smazat" }).click();
    await expect(page).toHaveURL("/");
}
