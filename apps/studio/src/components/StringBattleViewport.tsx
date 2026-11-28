import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { StringBattleScene } from '@satisfy/simulations';

interface Props {
  playing: boolean;
  resetToken: number;
  threadsPerBall: number;
  springStrength: number;
  ballSpeed: number;
}

export function StringBattleViewport({ playing, resetToken, threadsPerBall, springStrength, ballSpeed }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<StringBattleScene | null>(null);
  const playingRef = useRef(playing);
  const resetRef = useRef(resetToken);
  const optionsRef = useRef({ threadsPerBall, springStrength, ballSpeed });
  playingRef.current = playing;
  resetRef.current = resetToken;
  optionsRef.current = { threadsPerBall, springStrength, ballSpeed };

  useEffect(() => {
    if (!host.current) return;
    const scene = new StringBattleScene(optionsRef.current);
    sceneRef.current = scene;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(host.current.clientWidth, host.current.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    host.current.appendChild(renderer.domElement);
    let frame = 0;
    let last = performance.now();
    let seenReset = resetRef.current;
    let seenOptions = { ...optionsRef.current };

    const resize = () => {
      if (!host.current) return;
      renderer.setSize(host.current.clientWidth, host.current.clientHeight);
      scene.camera.aspect = host.current.clientWidth / host.current.clientHeight;
      scene.camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host.current);
    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const next = optionsRef.current;
      if (next.threadsPerBall !== seenOptions.threadsPerBall || next.springStrength !== seenOptions.springStrength || next.ballSpeed !== seenOptions.ballSpeed) {
        seenOptions = { ...next };
        scene.reset();
      }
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
    };
  }, []);

  return <div className="viewport" ref={host}>
    <div className="viewport-label"><span className="live-dot"/> LIVE PREVIEW</div>
    <div className="viewport-hint">TETHER PHYSICS · THREAD CAPTURE · LAST FIGHTER STANDING</div>
  </div>;
}
