'use strict';
// Development/test provider. Nothing is charged; "Mark as paid (test mode)" stands in for the webhook.
function placeholderQr(seed) {
  let s = 7; for (const ch of String(seed)) s = (s * 31 + ch.charCodeAt(0)) & 0x7fffffff;
  const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const finder = (x, y) => { for (const [a, b] of [[0, 0], [18, 0], [0, 18]]) { const u = x - a, v = y - b; if (u >= 0 && u < 7 && v >= 0 && v < 7) return u === 0 || u === 6 || v === 0 || v === 6 || (u >= 2 && u <= 4 && v >= 2 && v <= 4); } return null; };
  const cells = [];
  for (let y = 0; y < 25; y++) for (let x = 0; x < 25; x++) {
    const f = finder(x, y), quiet = (x < 8 && y < 8) || (x > 16 && y < 8) || (x < 8 && y > 16);
    if (f === true || (f === null && !quiet && r() > 0.52)) cells.push(`<rect x="${x}" y="${y}" width="1" height="1"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 27 27" shape-rendering="crispEdges" fill="#10202C"><rect x="-1" y="-1" width="27" height="27" fill="#fff"/>${cells.join('')}</svg>`;
}

function createMockProvider() {
  return {
    name: 'mock',
    testMode: true,
    async createIntent({ paymentId }) { return { providerRef: `mock_${paymentId}`, qrImage: null }; },
    async fetchStatus() { return null; }, // only the test-mode confirm endpoint marks mock payments paid
    async qr(payment) { return { type: 'image/svg+xml', body: Buffer.from(placeholderQr(payment.id)) }; },
    verifyWebhook() { return null; },
  };
}

module.exports = { createMockProvider };
