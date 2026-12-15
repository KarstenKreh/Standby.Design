import { useEffect } from 'react';
import { faviconHref } from './favicon';
import type { Tool } from './tool-nav';
import { readSegments } from './unified-hash';
import { decodeColorOrDefault } from './url-state/color';

export function useFavicon(tool: Tool, hash: string) {
  const href = faviconHref(tool, decodeColorOrDefault(readSegments(hash).c).brandHex);

  useEffect(() => {
    document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.setAttribute('href', href);
  }, [href]);
}
