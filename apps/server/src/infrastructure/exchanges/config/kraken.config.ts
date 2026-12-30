export const krakenPairs = [
  { rest: 'XBTUSD', id: 'BTC-USD', label: 'BTC/USD' },
  { rest: 'ETHUSD', id: 'ETH-USD', label: 'ETH/USD' },
] as const

export const krakenConfig = {
  pairsUrl:
    'https://api.kraken.com/0/public/AssetPairs?pair=' +
    krakenPairs.map((pair) => pair.rest).join(','),
  timeoutMs: 5000,
  online: 'online',
}
