declare global {
  interface Window {
    _fbq?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  }

  const fbq: (...args: unknown[]) => void;
}

export {};
