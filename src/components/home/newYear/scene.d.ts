export interface SceneApi {
  sync(): void;
  replay(): void;
  toggle(): void;
  toggleSound(): void;
  destroy(): void;
}
export function mountScene(
  root: HTMLElement,
  opts: {
    base: string;
    calm: boolean;
    left: () => number;
    onPhase: (phase: 'give' | 'count' | 'year') => void;
    onNum: (n: number) => void;
    onState: (s: { playing: boolean; scene: boolean; sound: boolean }) => void;
    onReady: () => void;
    onFail: () => void;
  }
): SceneApi;
