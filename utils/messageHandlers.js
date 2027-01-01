import { createTradeOffer } from "./createTrade.js";
import { getAccessToken, getSteamSessionID } from "./steam.js";
import { allowedSender, offerRequest, orderProblem, parsePageMessage, sameOrder } from "./checks.js";
import { fetchTradePayload, reportTradeSent } from "../services/EtherCSAPI.js";
import { env } from "../config/env.js";

const sending = new Set();

// A web page's request. It can only open the confirmation window: nothing is sent to Steam here.
async function handlePageMessage(message, sender) {
    if (!allowedSender(sender, env.site_origins)) return { status: 403, error: "Not allowed" };
    const request = parsePageMessage(message);
    if (!request) return { status: 400, error: "Unknown request" };

    if (request.type === "ping_extension") return { status: 200, message: "EtherCS extension is running." };

    await chrome.windows.create({
        url: chrome.runtime.getURL(`pages/confirm.html?order=${request.orderId}`),
        type: "popup", width: 420, height: 560,
    });
    return { status: 202, message: "Check the EtherCS window and confirm the trade." };
}

// The order as EtherCS has it now, checked. Used to show it and again just before sending.
async function loadOrder(orderId) {
    const result = await fetchTradePayload(orderId);
    if (!result.success) return { error: result.error };

    let steamId;
    try {
        steamId = (await getAccessToken()).steam_id;
    } catch {
        return { error: "Sign in to steamcommunity.com in this browser first." };
    }
    const problem = orderProblem(result.payload, orderId, steamId);
    return problem ? { error: problem } : { order: result.payload };
}

async function confirmSend(orderId, shown) {
    if (sending.has(orderId)) return { error: "This offer is already being sent." };
    sending.add(orderId);
    try {
        const { order, error } = await loadOrder(orderId);
        if (error) return { error };
        if (!sameOrder(shown, order)) return { error: "The order changed. Nothing was sent. Open it again." };

        const sessionID = await getSteamSessionID();
        const result = await createTradeOffer({ ...offerRequest(order), sessionID });
        const offerId = result.json?.tradeofferid;
        if (result.status !== 200 || !offerId) {
            return { error: result.json?.strError || "Steam refused the trade offer. Nothing was sent." };
        }

        const report = await reportTradeSent(orderId, String(offerId));
        return {
            offerId,
            needsConfirmation: Boolean(result.json.needs_mobile_confirmation || result.json.needs_email_confirmation),
            warning: report.success ? null
                : `The offer was sent, but EtherCS was not told (${report.error}). Enter offer ID ${offerId} on My Sales.`,
        };
    } catch (e) {
        return { error: e.message };
    } finally {
        sending.delete(orderId);
    }
}

export function registerMessageHandlers() {
    // The listeners return true at once so the reply channel stays open for the async answer
    const reply = (promise, sendResponse) => {
        promise.then(sendResponse, () => sendResponse({ status: 500, error: "Extension error" }));
        return true;
    };

    chrome.runtime.onMessageExternal?.addListener((message, sender, sendResponse) =>
        reply(handlePageMessage(message, sender), sendResponse));

    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (sender.id !== chrome.runtime.id) return false;
        // Our own confirmation window, as opposed to the Firefox page bridge
        if (sender.url?.startsWith(chrome.runtime.getURL("pages/confirm.html"))) {
            const id = Number(new URL(sender.url).searchParams.get("order"));
            if (message?.type === "load_order") return reply(loadOrder(id), sendResponse);
            if (message?.type === "confirm_send") return reply(confirmSend(id, message.shown), sendResponse);
            return false;
        }
        return reply(handlePageMessage(message, sender), sendResponse);
    });
}
