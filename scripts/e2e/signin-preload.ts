// No network: what the users API answers while the instance of the sign-in test is built.
globalThis.fetch = async (url) =>
  new Response(JSON.stringify(String(url).includes('/api/v4/users') ? [{ username: 'ana', id: 42 }] : { id: 41 }));
