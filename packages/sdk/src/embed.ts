import type { UserRole, WorkspaceMode } from '@elearningpad/shared';

export interface ElearningPadEmbedOptions {
  appUrl: string;
  roomSlug: string;
  mode?: WorkspaceMode;
  role?: UserRole;
  lineNumber?: number;
  webrtc?: boolean;
  theme?: 'system' | 'light' | 'dark';
  height?: string;
  title?: string;
  onMessage?: (event: { type: string; payload: unknown }) => void;
}

export interface MountedElearningPadHandle {
  iframe: HTMLIFrameElement;
  setMode: (mode: WorkspaceMode) => void;
  jumpToLine: (lineNumber: number) => void;
  destroy: () => void;
}

export function buildEmbedUrl(options: ElearningPadEmbedOptions): string {
  const base = options.appUrl.replace(/\/$/, '');
  const url = new URL(`${base}/room/${encodeURIComponent(options.roomSlug)}`);
  url.searchParams.set('embed', '1');
  if (options.mode) url.searchParams.set('mode', options.mode);
  if (options.role) url.searchParams.set('role', options.role);
  if (options.webrtc !== undefined) url.searchParams.set('webrtc', options.webrtc ? '1' : '0');
  if (options.theme) url.searchParams.set('theme', options.theme);
  if (options.lineNumber) url.hash = `L${options.lineNumber}`;
  return url.toString();
}

export function mountElearningPad(
  container: HTMLElement,
  options: ElearningPadEmbedOptions
): MountedElearningPadHandle {
  const iframe = document.createElement('iframe');
  iframe.src = buildEmbedUrl(options);
  iframe.title = options.title ?? `E-learningPad Studio — ${options.roomSlug}`;
  iframe.style.width = '100%';
  iframe.style.height = options.height ?? '680px';
  iframe.style.border = '1px solid rgba(100, 116, 139, 0.25)';
  iframe.style.borderRadius = '12px';
  iframe.allow = 'microphone; camera; display-capture; clipboard-write';
  container.replaceChildren(iframe);

  const expectedOrigin = new URL(options.appUrl).origin;
  const listener = (evt: MessageEvent) => {
    if (evt.origin !== expectedOrigin) return;
    if (evt.data && typeof evt.data === 'object' && 'type' in evt.data) {
      options.onMessage?.(evt.data as { type: string; payload: unknown });
    }
  };
  window.addEventListener('message', listener);

  return {
    iframe,
    setMode(mode: WorkspaceMode) {
      iframe.contentWindow?.postMessage({ type: 'elearningpad:set-mode', payload: { mode } }, expectedOrigin);
    },
    jumpToLine(lineNumber: number) {
      iframe.contentWindow?.postMessage({ type: 'elearningpad:jump-line', payload: { lineNumber } }, expectedOrigin);
    },
    destroy() {
      window.removeEventListener('message', listener);
      iframe.remove();
    },
  };
}

export function registerElearningPadElement(tagName = 'elearningpad-studio'): void {
  if (typeof window === 'undefined' || typeof customElements === 'undefined') return;
  if (customElements.get(tagName)) return;

  class ElearningPadStudioElement extends HTMLElement {
    private handle: MountedElearningPadHandle | null = null;

    static get observedAttributes() {
      return ['app-url', 'room', 'mode', 'role', 'line', 'webrtc', 'theme', 'height'];
    }

    connectedCallback() {
      this.render();
    }

    attributeChangedCallback() {
      if (this.isConnected) this.render();
    }

    disconnectedCallback() {
      this.handle?.destroy();
      this.handle = null;
    }

    private render() {
      this.handle?.destroy();
      const appUrl = this.getAttribute('app-url') || window.location.origin;
      const roomSlug = this.getAttribute('room') || 'cohort-lab-01';
      const mode = (this.getAttribute('mode') as WorkspaceMode | null) ?? 'pad';
      const role = (this.getAttribute('role') as UserRole | null) ?? 'collaborator';
      const lineAttr = this.getAttribute('line');
      const webrtc = this.getAttribute('webrtc') !== 'false';
      const theme = (this.getAttribute('theme') as 'system' | 'light' | 'dark' | null) ?? 'system';
      const height = this.getAttribute('height') ?? '640px';

      this.handle = mountElearningPad(this, {
        appUrl,
        roomSlug,
        mode,
        role,
        lineNumber: lineAttr ? Number(lineAttr) : undefined,
        webrtc,
        theme,
        height,
        onMessage: (evt) => {
          this.dispatchEvent(new CustomEvent('elearningpad-event', { detail: evt, bubbles: true }));
        },
      });
    }
  }

  customElements.define(tagName, ElearningPadStudioElement);
}
