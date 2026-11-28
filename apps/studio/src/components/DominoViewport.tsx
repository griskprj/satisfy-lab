import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { DominoScene } from '@satisfy/simulations';

interface Props {
  playing: boolean;
  resetToken: number;
  count: number;
  spacing: number;
  force: number;
  onCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
  outputSize?: { width: number; height: number } | null;
}

export function DominoViewport({ playing, resetToken, count, spacing, force, onCanvasReady, outputSize }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<DominoScene | null>(null);
  const playingRef = useRef(playing);
  const resetRef = useRef(resetToken);
  const outputSizeRef = useRef(outputSize);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  outputSizeRef.current = outputSize;

  playingRef.current = playing;
  resetRef.current = resetToken;

  useEffect(() => {
    if (!host.current) return;
    const scene = new DominoScene({ count, spacing, force });
    sceneRef.current = scene;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    rendererRef.current = renderer;
    renderer.setPixelRatio(outputSizeRef.current ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(outputSizeRef.current?.width ?? host.current.clientWidth, outputSizeRef.current?.height ?? host.current.clientHeight, !outputSizeRef.current);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    host.current.appendChild(renderer.domElement);
    onCanvasReady?.(renderer.domElement);

    let frame = 0;
    let last = performance.now();
    let seenReset = resetRef.current;

    const resize = () => {
      if (!host.current) return;
      renderer.setSize(host.current.clientWidth, host.current.clientHeight);
      scene.camera.aspect = outputSizeRef.current ? outputSizeRef.current.width / outputSizeRef.current.height : host.current.clientWidth / host.current.clientHeight;
      scene.camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host.current);

    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      if (resetRef.current !== seenReset) {
        scene.reset();
        seenReset = resetRef.current;
      }
      if (playingRef.current) scene.update(dt);
      renderer.render(scene.scene, scene.camera);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      scene.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      sceneRef.current = null;
      rendererRef.current = null;
      onCanvasReady?.(null);
    };
  }, [count, spacing, force]);

  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer || !host.current) return;
    const width = outputSize?.width ?? host.current.clientWidth;
    const height = outputSize?.height ?? host.current.clientHeight;
    renderer.setPixelRatio(outputSize ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, !outputSize);
    if (sceneRef.current) { sceneRef.current.camera.aspect = width / height; sceneRef.current.camera.updateProjectionMatrix(); }
  }, [outputSize]);

  useEffect(() => {
    if (playing) sceneRef.current?.play();
    else sceneRef.current?.pause();
  }, [playing]);

  return <div className="viewport" ref={host}>
    <div className="viewport-label"><span className="live-dot"/> LIVE PREVIEW</div>
    <div className="viewport-hint">CHAIN REACTION · RIGID BODY FALL · REAL-TIME</div>
  </div>;
}
