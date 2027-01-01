// Every decision about what may be sent or trusted. No browser APIs, so it can be tested.
const STEAM_ID64_BASE = 76561197960265728n;
const DIGITS = /^\d{1,20}$/;

export function allowedSender(sender, siteOrigins) {
    try {
        return Boolean(sender?.url) && siteOrigins.includes(new URL(sender.url).origin);
    } catch {
        return false;
    }
}

// The only two things a web page may ask for. Anything else, or any extra field, is refused.
export function parsePageMessage(message) {
    if (!message || typeof message !== "object") return null;
    const keys = Object.keys(message).sort().join();
    if (message.type === "ping_extension" && keys === "type") return message;
    if (message.type === "send_trade_offer" && keys === "orderId,type"
        && Number.isInteger(message.orderId) && message.orderId > 0) return message;
    return null;
}

// What EtherCS says the paid order is. Returns a reason to refuse it, or null.
export function orderProblem(order, orderId, signedInSteamId) {
    if (!order || typeof order !== "object") return "EtherCS did not return the order.";
    if (order.order_id !== orderId) return "This is not the order you asked for.";
    for (const key of ["item_assetid", "buyer_steam_id", "buyer_partner_id", "seller_steam_id"]) {
        if (typeof order[key] !== "string" || !DIGITS.test(order[key])) return "The order is incomplete.";
    }
    if (!/^[A-Za-z0-9_-]{1,32}$/.test(order.buyer_trade_token ?? "")) return "The buyer's trade link is invalid.";
    if (BigInt(order.buyer_steam_id) !== STEAM_ID64_BASE + BigInt(order.buyer_partner_id)) {
        return "The buyer's trade link does not belong to the buyer.";
    }
    if (order.buyer_steam_id === order.seller_steam_id) return "You cannot trade with yourself.";
    if (signedInSteamId && signedInSteamId !== order.seller_steam_id) {
        return "This browser is signed in to a different Steam account than the one selling the item.";
    }
    return null;
}

const COMPARED = ["order_id", "item_assetid", "buyer_steam_id", "buyer_trade_token", "price", "item_name"];

export function sameOrder(shown, current) {
    return COMPARED.every((key) => shown?.[key] === current?.[key]);
}

// The request Steam gets: exactly one item out, nothing in.
export function offerRequest(order) {
    return {
        toSteamID64: order.buyer_steam_id,
        tradeToken: order.buyer_trade_token,
        message: order.message,
        assetIDsToGive: [order.item_assetid],
        assetIDsToReceive: [],
        forceEnglish: true,
    };
}

// For a buyer: does an incoming Steam offer deliver exactly what was paid for, and ask for nothing?
export function incomingOfferProblem(offer, purchase) {
    if (!offer) return "Steam does not show this offer yet.";
    const partner = String(STEAM_ID64_BASE + BigInt(offer.accountid_other ?? 0));
    if (partner !== purchase.seller_steam_id) return "This offer is not from the seller. Do not accept it.";
    if ((offer.items_to_give ?? []).length) return "This offer asks for your items. Do not accept it.";
    const received = offer.items_to_receive ?? [];
    if (received.length !== 1 || String(received[0].assetid) !== purchase.item_assetid
        || String(received[0].appid) !== "730") {
        return "This offer does not contain the item you paid for. Do not accept it.";
    }
    return null;
}
