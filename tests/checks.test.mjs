import test from "node:test";
import assert from "node:assert/strict";
import {
    allowedSender, incomingOfferProblem, offerRequest, orderProblem, parsePageMessage, sameOrder,
} from "../utils/checks.js";

const SITE = ["https://ethercs.com"];
const order = {
    order_id: 7, item_assetid: "555", item_name: "AK", price: "100.00", buyer_steam_id: "76561197960265730",
    buyer_partner_id: "2", buyer_trade_token: "abc", seller_steam_id: "76561197960265729", message: "EtherCS",
};

test("only the site may talk to the extension", () => {
    assert.ok(allowedSender({ url: "https://ethercs.com/my-sales" }, SITE));
    for (const url of ["https://evil.example/", "https://ethercs.com.evil.example/", "http://ethercs.com/", "junk"]) {
        assert.equal(allowedSender({ url }, SITE), false, url);
    }
    assert.equal(allowedSender({}, SITE), false);
});

test("a page can name an order and nothing else", () => {
    assert.ok(parsePageMessage({ type: "send_trade_offer", orderId: 7 }));
    for (const message of [
        { type: "send_trade_offer", orderId: "7" }, { type: "send_trade_offer", orderId: -1 },
        { type: "send_trade_offer", orderId: 7, assetIDsToGive: ["1"] },
        { type: "send_trade_offer", payload: {} }, { type: "cancel" }, null,
    ]) {
        assert.equal(parsePageMessage(message), null, JSON.stringify(message));
    }
});

test("an order that does not add up is refused", () => {
    assert.equal(orderProblem(order, 7, order.seller_steam_id), null);
    assert.ok(orderProblem(order, 8, order.seller_steam_id));
    assert.ok(orderProblem(order, 7, "76561197960265999"));
    assert.ok(orderProblem({ ...order, buyer_partner_id: "3" }, 7));
    assert.ok(orderProblem({ ...order, item_assetid: "1,2" }, 7));
    assert.ok(orderProblem({ ...order, buyer_steam_id: order.seller_steam_id, buyer_partner_id: "1" }, 7));
});

test("a change after the user looked stops the send", () => {
    assert.ok(sameOrder(order, { ...order }));
    assert.equal(sameOrder(order, { ...order, buyer_steam_id: "76561197960265731" }), false);
    assert.equal(sameOrder(order, { ...order, item_assetid: "556" }), false);
});

test("exactly one item goes out and nothing comes back", () => {
    const request = offerRequest(order);
    assert.deepEqual([request.assetIDsToGive, request.assetIDsToReceive], [["555"], []]);
});

test("a buyer is warned about a wrong offer", () => {
    const purchase = { seller_steam_id: order.seller_steam_id, item_assetid: "555" };
    const offer = { accountid_other: 1, items_to_receive: [{ assetid: "555", appid: 730 }] };
    assert.equal(incomingOfferProblem(offer, purchase), null);
    assert.ok(incomingOfferProblem({ ...offer, accountid_other: 9 }, purchase));
    assert.ok(incomingOfferProblem({ ...offer, items_to_give: [{ assetid: "1" }] }, purchase));
    assert.ok(incomingOfferProblem({ ...offer, items_to_receive: [{ assetid: "1", appid: 730 }] }, purchase));
    assert.ok(incomingOfferProblem(undefined, purchase));
});
