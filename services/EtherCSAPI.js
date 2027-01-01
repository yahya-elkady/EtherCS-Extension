import { env } from "../config/env.js"

// Calls to EtherCS, with the user's own session cookie.
async function call(path, options = {}) {
    try {
        const resp = await fetch(`${env.ethercs_api_url}${path}`, {
            ...options,
            credentials: "include",
            headers: { "Content-Type": "application/json", "X-EtherCS-Extension": "1" },
        });
        const data = await resp.json().catch(() => null);
        if (!resp.ok || !data || typeof data !== "object") {
            const message = resp.status === 401
                ? "Sign in to EtherCS first."
                : data?.message || data?.error || `EtherCS error ${resp.status}`;
            return { success: false, error: message };
        }
        return data;
    } catch {
        return { success: false, error: "Could not reach EtherCS." };
    }
}

export async function fetchPendingTrades() {
    const data = await call("/me/get-pending-trades");
    return data.success && Array.isArray(data.trades) ? data : { success: false, trades: [] };
}

export const processMatchingOffers = (offers) =>
    call("/me/process-matching-offers", { method: "POST", body: JSON.stringify(offers) });

export const fetchTradePayload = (orderId) => call(`/get-trade-payload/${orderId}`);

export const reportTradeSent = (orderId, tradeOfferId) =>
    call("/me/trade-sent", { method: "POST", body: JSON.stringify({ order_id: orderId, trade_offer_id: tradeOfferId }) });

export const fetchStatus = () => call("/me/extension-status");
