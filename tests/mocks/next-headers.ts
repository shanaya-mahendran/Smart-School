// Mock for next/headers used only by tests. It keeps a mutable in-memory cookie jar.
type CookieRecord = { name: string; value: string; options?: Record<string, unknown> };

type Jar = { token: string | undefined; setCalls: CookieRecord[] };

const globalStore = globalThis as unknown as { __ssmsTestCookieJar?: Jar };
if (!globalStore.__ssmsTestCookieJar) {
  globalStore.__ssmsTestCookieJar = { token: undefined, setCalls: [] };
}

export function __getJar(): Jar {
  return globalStore.__ssmsTestCookieJar as Jar;
}

export function __clearJar() {
  const jar = __getJar();
  jar.token = undefined;
  jar.setCalls = [];
}

export function cookies() {
  const jar = __getJar();
  return {
    get(name: string) {
      if (name === "user_session" && jar.token) return { name, value: jar.token };
      return undefined;
    },
    set(name: string, value: string, options?: Record<string, unknown>) {
      jar.setCalls.push({ name, value, options });
      if (name === "user_session") jar.token = value || undefined;
    },
    delete(name: string) {
      if (name === "user_session") jar.token = undefined;
    },
  };
}
