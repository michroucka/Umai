import { expect, test } from "@playwright/test";
import { FAKE_ANTHROPIC_URL } from "../playwright.config";
import { deleteOpenRecipe, pairDevice } from "./helpers";

const SHARED_URL = "https://www.tiktok.com/@kuchar/video/1";

test("share a TikTok to Umai", async ({ page, request }) => {
    let recipeSaved = false;
    try {
        await pairDevice(page);
        await page.goto("/settings/share");
        await page.getByRole("button", { name: "Vytvořit token" }).click();
        const token = (await page.getByLabel("Token", { exact: true }).textContent())?.trim() ?? "";
        expect(token).not.toBe("");
        const headers = { Authorization: `Bearer ${token}` };

        const rejected = await request.post("/api/share", {
            headers: { Authorization: "Bearer neplatny-token" },
            data: { url: SHARED_URL },
        });
        expect(rejected.status()).toBe(401);

        const accepted = await request.post("/api/share", { headers, data: { url: SHARED_URL } });
        expect(accepted.status()).toBe(202);
        expect(await accepted.json()).toEqual({ message: "Posláno do Umai" });

        await expect(async () => {
            await page.goto("/");
            await expect(
                page.getByRole("link", { name: /Guacamole/ }).filter({ hasText: "Ke kontrole" }),
            ).toBeVisible();
        }).toPass({ timeout: 30_000 });
        recipeSaved = true;

        const sentRequest = await (await request.get(`${FAKE_ANTHROPIC_URL}/last-request`)).json();
        const sentContent: { type: string }[] = sentRequest.messages[0].content;
        expect(sentContent.filter((block) => block.type === "image").length).toBeGreaterThan(0);
        const sentText = JSON.stringify(sentContent);
        expect(sentText).toContain("Rozmačkej avokádo.");
        expect(sentText).toContain("Guacamole recept");

        const duplicate = await request.post("/api/share", { headers, data: { url: SHARED_URL } });
        expect(duplicate.status()).toBe(202);
        expect(await duplicate.json()).toEqual({ message: "Už uloženo: Guacamole" });

        await page.goto("/settings/share");
        await expect(page.getByRole("link", { name: "Guacamole" })).toBeVisible();

        await page.goto("/");
        await page.getByText("Guacamole").first().click();
        const sourceLink = page.getByRole("link", { name: "TikTok" });
        await expect(sourceLink).toHaveAttribute("href", "https://tiktok.com/@kuchar/video/1");
        await expect(sourceLink).toHaveAttribute("target", "_blank");

        await page.getByRole("button", { name: "Další možnosti" }).click();
        await page.getByRole("menuitem", { name: "Upravit" }).click();
        await expect(page.getByLabel("Odkaz na zdroj")).toHaveValue("https://tiktok.com/@kuchar/video/1");
        await page.getByLabel("Odkaz na zdroj").fill("");
        await page.getByRole("button", { name: "Uložit" }).click();
        await expect(page).toHaveURL(/\/recipes\/\d+$/);
        await expect(page.getByRole("heading", { name: "Guacamole" })).toBeVisible();
        await expect(page.getByRole("link", { name: "TikTok" })).toBeHidden();
    } finally {
        if (!recipeSaved) {
            // The poll may have failed only because it was slow: wait for the recipe so it does not leak into other specs.
            await expect(async () => {
                await page.goto("/");
                await expect(page.getByText("Guacamole").first()).toBeVisible();
            })
                .toPass({ timeout: 15_000 })
                .then(() => (recipeSaved = true))
                .catch(() => undefined);
        }
        if (recipeSaved) {
            await page.goto("/");
            await page.getByText("Guacamole").first().click();
            await deleteOpenRecipe(page);
        }
    }
});
