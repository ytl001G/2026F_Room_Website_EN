import type { Plugin } from 'vite';
export const sourcePath: string;
export const moduleId: string;
export function readOriginalDocument(path?: string): {
  title: string;
  headHtml: string;
  bodyHtml: string;
  scripts: string[];
};
export function playerHead(headHtml: string): string;
export function playerBody(bodyHtml: string, script: string): string;
export function upstreamHintphone(): Plugin;
