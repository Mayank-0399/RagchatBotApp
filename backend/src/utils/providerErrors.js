export function providerError(label, error) {
  const status = error.response?.status;
  const data = error.response?.data;
  const googleMessage = data?.error?.message;
  const apifyMessage = data?.error?.message || data?.message;
  const detail = googleMessage || apifyMessage || error.message;

  return new Error(`${label} failed${status ? ` (${status})` : ''}: ${detail}`);
}
