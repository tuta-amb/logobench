export function chaosFromURL(params: URLSearchParams) {
  const explicit = params.get('chaos')
  return explicit === null ? !params.has('seed') : explicit === '1'
}

export function fieldFromURL(params: URLSearchParams, maxField: number) {
  const explicit = params.get('field')
  if (explicit === '8' || explicit === '10') return Number(explicit)
  return params.has('seed') ? 8 : maxField
}
