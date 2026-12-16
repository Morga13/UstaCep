import "@testing-library/jest-dom/vitest";
import "fake-indexeddb/auto";

// jsdom'da bulunmayan tarayicı API'leri icin basit karsilamalar.
if (typeof window !== "undefined" && !window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

if (typeof window !== "undefined" && !window.scrollTo) {
  window.scrollTo = () => {};
}
