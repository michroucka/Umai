import { expect, test } from "@playwright/test";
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
        recipeSaved = true;

        await expect(async () => {
            await page.goto("/");
            await expect(
                page.getByRole("link", { name: /Guacamole/ }).filter({ hasText: "Ke kontrole" }),
            ).toBeVisible();
        }).toPass({ timeout: 30_000 });

        const duplicate = await request.post("/api/share", { headers, data: { url: SHARED_URL } });
        expect(duplicate.status()).toBe(202);
        expect(await duplicate.json()).toEqual({ message: "Už uloženo: Guacamole" });

        await page.goto("/settings/share");
        await expect(page.getByRole("link", { name: "Guacamole" })).toBeVisible();
    } finally {
        if (recipeSaved) {
            await page.goto("/");
            await page.getByText("Guacamole").first().click();
            await deleteOpenRecipe(page);
        }
    }
});
