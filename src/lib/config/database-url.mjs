// Plain JavaScript, because the scripts and drizzle.config.ts use it as well as the app.

const LOCAL_HOSTS = ["127.0.0.1", "localhost", "[::1]"];

/**
 * The driver encrypts a connection only when the address asks for it. So ask for it on every
 * database that isn't on this machine, unless the address already says what it wants (`sslmode`).
 * `require` refuses a server without TLS, but does not check whose certificate it shows:
 * Supabase signs its own, so that takes `sslmode=verify-full&sslrootcert=<file>`.
 * @param {string} url
 * @returns {string}
 */
export function withTls(url) {
  if (!URL.canParse(url)) return url; // left for whoever uses it to refuse
  const { hostname, search, searchParams } = new URL(url);
  if (LOCAL_HOSTS.includes(hostname) || searchParams.has("sslmode") || searchParams.has("ssl")) {
    return url;
  }
  return `${url}${search ? "&" : "?"}sslmode=require`;
}
