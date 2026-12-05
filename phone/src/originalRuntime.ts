import {
  bodyHtml,
  playerBodyHtml,
  playerHeadHtml,
  headHtml,
  title,
  runOriginal,
  runPlayer,
} from 'virtual:upstream-hintphone';
import type { PlayerConnect } from './playerTypes';

/** A React-owned leaf integrates the original DOM renderer without changing its behavior. */
export function mountOriginalHintphone(
  host: HTMLElement,
  connect?: PlayerConnect,
) {
  const timeouts = new Set<number>();
  const intervals = new Set<number>();
  const listeners: Array<() => void> = [];
  const extraHeadNodes: Node[] = [];
  const originalTitle = document.title;
  let active = true;
  const backstage = document.createElement('div');
  backstage.innerHTML = connect ? playerBodyHtml : bodyHtml;
  host.append(...backstage.childNodes);
  const head = document.createElement('template');
  head.innerHTML = connect ? playerHeadHtml : headHtml;
  const headNodes = [...head.content.childNodes];
  document.head.append(head.content);
  document.title = title;

  const setTimeoutScoped = ((
    handler: TimerHandler,
    delay?: number,
    ...args: unknown[]
  ) => {
    const id = window.setTimeout(() => {
      timeouts.delete(id);
      if (active && typeof handler === 'function') handler(...args);
    }, delay);
    timeouts.add(id);
    return id;
  }) as typeof window.setTimeout;
  const setIntervalScoped = ((
    handler: TimerHandler,
    delay?: number,
    ...args: unknown[]
  ) => {
    const id = window.setInterval(() => {
      if (active && typeof handler === 'function') handler(...args);
    }, delay);
    intervals.add(id);
    return id;
  }) as typeof window.setInterval;
  const addEventListenerScoped = ((
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions,
  ) => {
    window.addEventListener(type, listener, options);
    listeners.push(() => window.removeEventListener(type, listener, options));
  }) as typeof window.addEventListener;

  // DOM lookups stay inside this component. Native DOM methods keep their receiver.
  // The original editor appends its dynamic stylesheet to document.head; track it too.
  const scopedHead = new Proxy(document.head, {
    get(target, property) {
      if (property === 'append')
        return (...nodes: Array<Node | string>) => {
          extraHeadNodes.push(
            ...nodes.filter((node): node is Node => node instanceof Node),
          );
          target.append(...nodes);
        };
      const value = Reflect.get(target, property, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
  const scopedDocument = new Proxy(document, {
    get(target, property) {
      if (property === 'head') return scopedHead;
      if (property === 'getElementById')
        return (id: string) =>
          host.querySelector(`[id="${CSS.escape(id)}"]`) ??
          backstage.querySelector(`[id="${CSS.escape(id)}"]`);
      if (property === 'querySelector')
        return (selector: string) =>
          host.querySelector(selector) ?? backstage.querySelector(selector);
      if (property === 'querySelectorAll')
        return (selector: string) => {
          const visible = host.querySelectorAll(selector);
          return visible.length
            ? visible
            : backstage.querySelectorAll(selector);
        };
      const value = Reflect.get(target, property, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });

  const dispose = () => {
    active = false;
    timeouts.forEach((id) => window.clearTimeout(id));
    intervals.forEach((id) => window.clearInterval(id));
    listeners.forEach((remove) => remove());
    [...headNodes, ...extraHeadNodes].forEach((node) =>
      node.parentNode?.removeChild(node),
    );
    host.replaceChildren();
    backstage.replaceChildren();
    document.title = originalTitle;
  };
  try {
    if (connect) {
      runPlayer(
        host,
        connect,
        scopedDocument,
        setTimeoutScoped,
        setIntervalScoped,
        addEventListenerScoped,
      );
      const proto = host.querySelector('#proto') as HTMLElement;
      const stage = host.querySelector('#pv-stage')!;
      const playerRoot = document.createElement('section');
      playerRoot.id = 'proto';
      playerRoot.className = proto.className + ' phone-only';
      playerRoot.style.cssText = proto.style.cssText;
      playerRoot.append(stage);
      backstage.append(...host.childNodes);
      host.append(playerRoot);
    } else
      runOriginal(
        scopedDocument,
        setTimeoutScoped,
        setIntervalScoped,
        addEventListenerScoped,
      );
  } catch (error) {
    dispose();
    throw error;
  }
  return dispose;
}
