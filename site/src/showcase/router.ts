import { useEffect, useState } from 'react';

export type Route =
  | { page: 'screens'; screen: string | null }
  | { page: 'dialogs'; open: string | null }
  | { page: 'components' }
  | { page: 'reading-test' }
  | { page: 'login-comparison' }
  | { page: 'boot-sounds' }
  | { page: 'hint-lab' };

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#\/?/, '');
  const [path, query = ''] = raw.split('?');
  const params = new URLSearchParams(query);
  if (path === 'dialogs') return { page: 'dialogs', open: params.get('open') };
  if (path === 'components') return { page: 'components' };
  if (path === 'boot-sounds') return { page: 'boot-sounds' };
  if (path === 'hint-lab') return { page: 'hint-lab' };
  if (path === 'login-comparison') return { page: 'login-comparison' };
  if (path === 'reading-test') return { page: 'reading-test' };
  return { page: 'screens', screen: params.get('id') };
}

export function toHash(route: Route): string {
  if (route.page === 'dialogs') return route.open ? `#/dialogs?open=${encodeURIComponent(route.open)}` : '#/dialogs';
  if (route.page === 'components') return '#/components';
  if (route.page === 'boot-sounds') return '#/boot-sounds';
  if (route.page === 'hint-lab') return '#/hint-lab';
  if (route.page === 'login-comparison') return '#/login-comparison';
  if (route.page === 'reading-test') return '#/reading-test';
  return route.screen ? `#/screens?id=${encodeURIComponent(route.screen)}` : '#/screens';
}

export function useHashRoute(): [Route, (route: Route) => void] {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  const navigate = (next: Route) => {
    window.location.hash = toHash(next);
  };
  return [route, navigate];
}
