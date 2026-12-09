import { expect, test } from "@playwright/test";
import { FAKE_ANTHROPIC_URL } from "../playwright.config";
import { deleteOpenRecipe, pairDevice } from "./helpers";

const TWO_BY_TWO_PNG = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFElEQVR4nGP4z8DAAMIM////ZwAAHu8E/KPItPcAAAAASUVORK5CYII=",
    "base64",
);

// The import talks to e2e/fake-anthropic-api.mjs, which always answers with a Guacamole recipe.
test("import a recipe from text, review it in the form and save it", async ({ page, request }) => {
    await pairDevice(page);
    await page.goto("/recipes/new");
    await page.getByRole("button", { name: "Text" }).click();
    await page.getByLabel("Text receptu").fill("Guacamole: 2 avokáda, 1 limetka. Avokádo rozmačkej.");
    await page.getByLabel("Doplňující pokyny (nepovinné)").fill("bez koriandru");
    await page.getByRole("button", { name: "Importovat" }).click();

    await expect(page.getByLabel("Název receptu")).toHaveValue("Guacamole");
    await expect(page.locator('[name="ingredients.0.name"]')).toHaveValue("Avokádo");
    await expect(page.locator('[name="ingredients.0.amountMax"]')).toHaveValue("3");
    await expect(page.getByRole("button", { name: "Odebrat štítek Polévka" })).toBeVisible();
    const sentRequest = await (await request.get(`${FAKE_ANTHROPIC_URL}/last-request`)).json();
    const sentText = JSON.stringify(sentRequest.messages);
    expect(sentText).toContain("2 avokáda, 1 limetka");
    expect(sentText).toContain("bez koriandru");

    await page.getByRole("button", { name: "Uložit" }).click();
    await expect(page).toHaveURL("/");
    await page.getByText("Guacamole").click();
    await expect(page.getByRole("heading", { name: "Guacamole" })).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: "Avokádo" })).toContainText("2–3 ks");
    await expect(page.getByText("Rozmačkej 2–3 avokáda vidličkou a zakápni limetkou.")).toBeVisible();

    await deleteOpenRecipe(page);
    await expect(page.getByText("Guacamole")).toBeHidden();
});

test("import a recipe from photos and save it", async ({ page, request }) => {
    await pairDevice(page);
    await page.goto("/recipes/new");
    await page.getByRole("button", { name: "Fotka" }).click();
    await page.getByLabel("Přidat fotky").setInputFiles([
        { name: "recept-1.png", mimeType: "image/png", buffer: TWO_BY_TWO_PNG },
        { name: "recept-2.png", mimeType: "image/png", buffer: TWO_BY_TWO_PNG },
    ]);
    await page.getByRole("button", { name: "Importovat" }).click();

    await expect(page.getByLabel("Název receptu")).toHaveValue("Guacamole");
    const sentRequest = await (await request.get(`${FAKE_ANTHROPIC_URL}/last-request`)).json();
    const imageBlocks = sentRequest.messages[0].content.filter((block: { type: string }) => block.type === "image");
    expect(imageBlocks).toHaveLength(2);
    for (const block of imageBlocks) {
        expect(block.source.media_type).toBe("image/jpeg");
    }

    await page.getByRole("button", { name: "Uložit" }).click();
    await expect(page).toHaveURL("/");
    await page.getByText("Guacamole").click();
    await expect(page.getByRole("heading", { name: "Guacamole" })).toBeVisible();

    await deleteOpenRecipe(page);
    await expect(page.getByText("Guacamole")).toBeHidden();
});

test("import errors are shown and the import can be retried", async ({ page }) => {
    await pairDevice(page);
    await page.goto("/recipes/new");

    await page.getByLabel("Odkaz na recept").fill("http://127.0.0.1/recept");
    await page.getByRole("button", { name: "Importovat" }).click();
    await expect(page.getByText("Adresy z lokální sítě nejsou povolené.")).toBeVisible();

    await page.getByRole("button", { name: "Text" }).click();
    await page.getByLabel("Text receptu").fill("CHYBA");
    await page.getByRole("button", { name: "Importovat" }).click();
    await expect(page.getByText(/^Chyba AI \(400\)/)).toBeVisible();
    await expect(page.getByLabel("Název receptu")).toBeHidden();
});
