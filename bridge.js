// Firefox has no externally_connectable, so the page talks to the extension through this script.
window.addEventListener("message", async (event) => {
    if (event.source !== window || event.origin !== window.location.origin) return;
    if (event.data?.to !== "ethercs-extension") return;
    const response = await chrome.runtime.sendMessage(event.data.message);
    window.postMessage({ from: "ethercs-extension", id: event.data.id, response }, window.location.origin);
});
