export interface SceneState {
  playing: boolean;
  scene: boolean;
  sound: boolean;
  /** 'ask': the phone wants a tap before it shares its tilt (iPhone). */
  tilt: 'none' | 'ask' | 'on';
}
export interface SceneApi {
  sync(): void;
  replay(): void;
  toggle(): void;
  toggleSound(): void;
  tilt(): void;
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
    onState: (s: SceneState) => void;
    onReady: () => void;
    onFail: () => void;
  }
): SceneApi;
