import { fetchStatus } from "../services/EtherCSAPI.js";
import { incomingOfferProblem } from "../utils/checks.js";
import { fetchReceivedOffers } from "../utils/fetchTrades.js";
import { env } from "../config/env.js";

const add = (parent, tag, text = "", className = "") => {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = className;
    parent.append(node);
    return node;
};

async function render() {
    const status = await fetchStatus();
    const message = document.getElementById("message");
    const content = document.getElementById("content");
    if (!status.success) {
        message.textContent = status.error;
        message.className = "bad";
        return;
    }
    message.textContent = status.sales.length || status.purchases.length ? "" : "Nothing is waiting for you.";

    // Offers are only read when a purchase is waiting for one
    let offers = null;
    if (status.purchases.some((p) => p.offer_id && p.status === "OfferSent")) {
        offers = await fetchReceivedOffers().catch(() => null);
    }

    for (const [title, orders, page] of [["Selling", status.sales, "my-sales"], ["Buying", status.purchases, "my-purchases"]]) {
        if (!orders.length) continue;
        add(content, "h2", title);
        for (const order of orders) {
            const card = add(content, "div", "", "card");
            add(card, "strong", order.item_name);
            add(card, "div", order.status_label, "muted");
            if (title === "Buying" && order.status === "OfferSent") {
                if (!offers) {
                    add(card, "div", "Sign in to Steam in this browser to check the offer.", "muted");
                } else {
                    const problem = incomingOfferProblem(
                        offers.find((o) => String(o.tradeofferid) === order.offer_id), order);
                    add(card, "div", problem ?? "The offer matches your order. Safe to accept.", problem ? "bad" : "good");
                }
            }
            const link = add(card, "a", "Open on EtherCS");
            link.href = `${env.site_origins[0]}/${page}`;
            link.target = "_blank";
        }
    }
}

render();
