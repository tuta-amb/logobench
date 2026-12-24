// Codes and bits are defined by the Blood race engine. These are their UI/CSV names.
export const hazards = [
  { name: 'Tung Tung Tung Sahur', key: 'sahur', detail: 'A wooden guest bonks nearby logos sideways.' },
  { name: 'Rate Limit', key: 'rate_limit', detail: 'Nearby logos lose most of their speed.' },
  { name: 'Context Overflow', key: 'context_overflow', detail: 'Nearby logos get scattered upward and sideways.' },
] as const

export function chaosFromURL(params: URLSearchParams) {
  return params.has('chaos') ? params.get('chaos') === '1' : !params.has('seed')
}
