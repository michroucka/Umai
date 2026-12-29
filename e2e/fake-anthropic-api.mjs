// Stands in for the Anthropic API during the E2E tests: the recipe import runs on the server,
// so the browser cannot mock it. playwright.config.ts starts it on the port given as the first
// argument and points ANTHROPIC_BASE_URL here.
//
// POST /v1/messages     answers with FAKE_RECIPE as structured output, or a 400 when the text contains "CHYBA"
//                       (a photo import request with image blocks is answered the same way);
//                       a recipe upgrade request (system prompt "vylepšuje uložený recept") gets the recipe's own
//                       steps with a scalable amount appended instead
// POST /v1/audio/transcriptions  answers with a fixed transcript (the share import's transcription service)
// GET  /last-request    returns the body of the last POST, so a test can check what the app sent

import { createServer } from "node:http";

const FAKE_RECIPE = {
    name: "Guacamole",
    portions: 2,
    prepTimeMinutes: 10,
    imageUrl: null,
    noRecipeReason: null,
    ingredients: [
        { name: "Avokádo", amount: 2, amountMax: 3, unit: "ks", note: "zralé" },
        { name: "Limetka", amount: 1, amountMax: null, unit: "ks", note: null },
    ],
    steps: ["Rozmačkej {2}–{3} avokáda vidličkou a zakápni limetkou."],
    tags: ["Polévka"],
};

let lastRequestBody = null;

function sendJson(response, status, body) {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify(body));
}

function isUpgradeRequest(body) {
    const system = typeof body.system === "string" ? body.system : JSON.stringify(body.system);
    return system.includes("vylepšuje uložený recept");
}

function buildUpgradeAnswer(body) {
    const content = body.messages[0].content;
    const text = typeof content === "string" ? content : content.map((block) => block.text).join("");
    const recipe = JSON.parse(text.match(/<recept>([\s\S]*?)<\/recept>/)[1]);
    return {
        steps: recipe.steps.map((step) => ({ id: step.id, content: `${step.content} Přidejte {1} lžíci.` })),
        ingredientNotes: recipe.ingredients.map((ingredient) => ({ id: ingredient.id, note: ingredient.note })),
    };
}

const server = createServer(async (request, response) => {
    if (request.method === "GET" && request.url === "/last-request") {
        sendJson(response, 200, lastRequestBody);
        return;
    }

    if (request.method === "POST" && request.url === "/v1/audio/transcriptions") {
        request.resume();
        await new Promise((resolve) => request.on("end", resolve));
        sendJson(response, 200, { text: "Rozmačkej avokádo." });
        return;
    }

    let rawBody = "";
    for await (const chunk of request) rawBody += chunk;
    lastRequestBody = JSON.parse(rawBody);

    if (rawBody.includes("CHYBA")) {
        sendJson(response, 400, {
            type: "error",
            error: { type: "invalid_request_error", message: "Testovací chyba" },
        });
        return;
    }

    const answer = isUpgradeRequest(lastRequestBody) ? buildUpgradeAnswer(lastRequestBody) : FAKE_RECIPE;

    sendJson(response, 200, {
        id: "msg_e2e",
        type: "message",
        role: "assistant",
        model: lastRequestBody.model,
        content: [{ type: "text", text: JSON.stringify(answer) }],
        stop_reason: "end_turn",
        stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 1 },
    });
});

server.listen(Number(process.argv[2]), "127.0.0.1", () => console.log("Fake Anthropic API ready"));
