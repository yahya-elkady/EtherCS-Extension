export const storageKey = {
    ACCESS_TOKEN: 'access_token',
    LAST_TRADE_PING_ATTEMPT: 'last_trade_ping_attempt',
};

// The access token is a key to the Steam account: it is kept in memory only, never on disk
const area = (key) => (key === storageKey.ACCESS_TOKEN ? chrome.storage.session : chrome.storage.local);

class Store {
    async get(key) {
        const data = await area(key).get(key);
        if (!data || !(key in data)) return null;

        try {
            return JSON.parse(data[key]);
        } catch (e) {
            return data[key];
        }
    }

    async set(key, value) {
        return area(key).set({ [key]: JSON.stringify(value) });
    }

    async remove(key) {
        return area(key).remove(key);
    }
}

export const store = new Store();