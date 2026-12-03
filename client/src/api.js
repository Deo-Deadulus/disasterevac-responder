// Every screen talks to the server through this module, so Firebase or a real API can replace it later.
async function call(path, body) {
  const res = await fetch('/api' + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}
export const api = {
  signin: (email, password) => call('/signin', { email, password }),
  state: () => call('/state'),
  advance: note => call('/advance', { note }),
  giveBack: reason => call('/return', { reason }),
  duty: on => call('/duty', { on }),
  ack: () => call('/ack', {}),
  assign: kind => call('/demo/assign', { kind }),
  withdraw: () => call('/demo/withdraw', {}),
  update: () => call('/demo/update', {}),
  reset: () => call('/demo/reset', {})
};
