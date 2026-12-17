import { useCallback, useEffect, useState } from 'react';

const endpoint = 'http://127.0.0.1:8000';
const storageKey = 'archlens-agent-session';
const offline =
  'Cannot reach the local agent. Check the terminal, website address and browser permission for local network access.';

async function send(path, { headers, ...options } = {}, token) {
  try {
    return await fetch(endpoint + path, {
      ...options,
      headers: { ...headers, ...(token && { Authorization: 'Bearer ' + token }) },
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error(offline);
  }
}

export default function useAgent() {
  // null during hydration, '' for the original local development server.
  const [origin, setOrigin] = useState(null);
  const [token, setToken] = useState('');
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    const local = ['localhost', '127.0.0.1'].includes(location.hostname);
    const paired =
      !local ||
      process.env.NEXT_PUBLIC_ARCHLENS_AGENT === '1' ||
      new URLSearchParams(location.search).get('agent') === '1';
    setOrigin(paired ? location.origin : '');
    const saved = paired && sessionStorage.getItem(storageKey);
    if (!saved) return;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    setChecking(true);
    send('/agent/session', { signal: controller.signal }, saved)
      .then((response) => {
        if (controller.signal.aborted) return;
        if (response.ok) setToken(saved);
        else sessionStorage.removeItem(storageKey);
      })
      .catch(() => {})
      .finally(() => {
        clearTimeout(timer);
        setChecking(false);
      });
    return () => controller.abort();
  }, []);

  const forget = useCallback(() => {
    sessionStorage.removeItem(storageKey);
    setToken('');
  }, []);

  const request = useCallback(
    async (path, options) => {
      if (origin === null || (origin && !token)) throw new Error('Connect your local agent first.');
      const response = await send(path, options, token).catch((error) => {
        if (origin && error.name !== 'AbortError') forget();
        throw error;
      });
      if (origin && response.status === 401) {
        forget();
        throw new Error('Your connection expired. Connect again with the latest terminal code.');
      }
      return response;
    },
    [origin, token, forget],
  );

  async function connect(code) {
    if (!/^[a-f0-9]{20}$/i.test(code.trim())) {
      throw new Error('Enter the 20-character pairing code printed by the agent.');
    }
    const response = await send('/agent/pair', {
      method: 'POST',
      headers: { 'X-ArchLens-Code': code.trim().toLowerCase() },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.token) throw new Error(data.detail || 'Check your agent version.');
    sessionStorage.setItem(storageKey, data.token);
    setToken(data.token);
  }

  async function disconnect() {
    try {
      await request('/agent/session', { method: 'DELETE' });
    } finally {
      forget();
    }
  }

  return {
    origin,
    checking,
    request,
    connect,
    disconnect,
    ready: origin === '' || Boolean(token),
  };
}
