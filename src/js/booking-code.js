// Packs a booking into a short code for the confirmation link (URL fragment),
// so no server is needed: the link itself carries the booking.
// Fragments (#…) are never sent to the web server, so the data stays out of server logs.

const toB64u = (bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64u = (str) => {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};
const pipe = async (bytes, stream) =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

export async function encodeBooking(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  try {
    if (typeof CompressionStream !== 'undefined') return `z${toB64u(await pipe(bytes, new CompressionStream('deflate-raw')))}`;
  } catch {
    /* fall back to plain */
  }
  return `j${toB64u(bytes)}`;
}

export async function decodeBooking(code) {
  const kind = code.charAt(0);
  let bytes = fromB64u(code.slice(1));
  if (kind === 'z') {
    if (typeof DecompressionStream === 'undefined') throw new Error('old-browser');
    bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
  } else if (kind !== 'j') throw new Error('invalid');
  return JSON.parse(new TextDecoder().decode(bytes));
}

// Phone number → digits for wa.me (country code, no + or 00)
export const waDigits = (phone) => String(phone || '').replace(/[^\d+]/g, '').replace(/^\+/, '').replace(/^00/, '');
