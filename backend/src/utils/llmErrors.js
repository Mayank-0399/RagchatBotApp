export function llmError(error) {
  const responseError = error.response?.data?.error;
  const nestedMessage = responseError?.message || error.error?.message;
  const status = error.response?.status || error.status;
  const message = nestedMessage || error.message || 'Unknown LLM error';

  return new Error(`DeepSeek request failed${status ? ` (${status})` : ''}: ${message}`);
}
