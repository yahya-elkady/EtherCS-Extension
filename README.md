# EtherCS extension

Sends the seller's trade offer for a paid order, tells EtherCS what Steam says about offers, and warns a buyer about a wrong one.

## How a trade is sent

1. The EtherCS page can only name an order number.
2. The extension asks EtherCS for that order itself and shows the item and the buyer in its own window.
3. On **Send**, it asks again, refuses if anything changed, and sends exactly one item.

## Development

Load this folder as an unpacked extension. It talks to `http://ethercs.com:3000`.

```
npm test
npm run build            # dist/chrome and dist/firefox for https://ethercs.com
```

The Steam access token stays in memory, is never logged and is never sent to EtherCS.

After publishing to a store, set the extension's ID as `EXTENSION_ID` on the server.
