// Switches for whole features. The code of a feature that is off stays in place, so turning it on again is one line.

// Chợ Đêm (player-to-player swaps). Off: no button, no intents; whatever it was holding goes back to its owners (see lib/server/market.ts).
export const MARKET_ON: boolean = false;

// Tháp Thử Luyện (daily tower climb). Off (2026-12-02: the game should feel lighter, less to do each day): no tile, no window, no intents, no mention in the guides. The save keeps its tower data.
export const TOWER_ON: boolean = false;
