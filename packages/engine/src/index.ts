export interface SimulationController { play(): void; pause(): void; reset(): void; dispose(): void; }
export type RenderQuality = 'preview' | 'final';
