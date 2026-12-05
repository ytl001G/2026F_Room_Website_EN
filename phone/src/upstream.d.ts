declare module 'virtual:upstream-hintphone' {
  import type { PlayerConnect } from './playerTypes';
  export function runPlayer(
    host: HTMLElement,
    connect: PlayerConnect,
    document: Document,
    setTimeout: typeof window.setTimeout,
    setInterval: typeof window.setInterval,
    addEventListener: typeof window.addEventListener,
  ): void;
  export const title: string;
  export const headHtml: string;
  export const bodyHtml: string;
  export const playerHeadHtml: string;
  export const playerBodyHtml: string;
  export function runOriginal(
    document: Document,
    setTimeout: typeof window.setTimeout,
    setInterval: typeof window.setInterval,
    addEventListener: typeof window.addEventListener,
  ): void;
}
