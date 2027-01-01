const $ = (id) => document.getElementById(id);
const say = (text, tone = "") => { $("message").textContent = text; $("message").className = tone; };

$("cancel").addEventListener("click", () => window.close());

const { order, error } = await chrome.runtime.sendMessage({ type: "load_order" });
if (error) {
    say(error, "bad");
} else {
    $("image").src = order.icon_url;
    $("image").alt = order.item_name;
    $("item").textContent = order.item_name;
    $("price").textContent = `Sold for $${order.price} · order #${order.order_id}`;
    $("buyer").textContent = order.buyer_name;
    $("buyer-id").textContent = `SteamID ${order.buyer_steam_id}`;
    $("order").hidden = false;
    $("send").disabled = false;
    say("");
}

$("send").addEventListener("click", async () => {
    $("send").disabled = true;
    say("Sending…");
    const result = await chrome.runtime.sendMessage({ type: "confirm_send", shown: order });
    if (result.error) {
        say(result.error, "bad");
        return;
    }
    $("cancel").textContent = "Close";
    say(result.warning || (result.needsConfirmation
        ? "Sent. Now confirm it in the Steam app or your email."
        : "Sent. The buyer can accept it now."), result.warning ? "bad" : "good");
});
