"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

interface Revenue3DProps {
  values: number[];
  selected: number;
  active: number | null;
  onHover: (index: number | null) => void;
  onSelect: (index: number) => void;
  onReady: () => void;
}

interface Palette {
  accent: string;
  body: string;
  floor: string;
  text: string;
}

const BAR = 0.62;
const MAX_H = 5.2;

function readPalette(): Palette {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(name).trim();
  return { accent: v("--accent"), body: v("--border"), floor: v("--bg"), text: v("--text") };
}

function Bars({ values, selected, active, onHover, onSelect, palette, still }: Omit<Revenue3DProps, "onReady"> & { palette: Palette; still: boolean }) {
  const n = values.length;
  const max = Math.max(1, ...values);
  const targets = useMemo(() => values.map((v) => 0.25 + (v / max) * MAX_H), [values, max]);
  const heights = useRef<number[]>(targets.map((t) => (still ? t : 0)));
  const bodies = useRef<(THREE.Mesh | null)[]>([]);
  const caps = useRef<(THREE.Mesh | null)[]>([]);
  const mirrors = useRef<(THREE.Mesh | null)[]>([]);
  const born = useRef<number | null>(null);
  const { camera, size, pointer } = useThree();

  const accent = useMemo(() => new THREE.Color(palette.accent), [palette.accent]);
  const body = useMemo(() => new THREE.Color(palette.body).lerp(new THREE.Color(palette.text), 0.1), [palette.body, palette.text]);
  const lit = useMemo(() => new THREE.Color(palette.body).lerp(new THREE.Color(palette.text), 0.38), [palette.body, palette.text]);

  useFrame((state, delta) => {
    if (born.current === null) born.current = state.clock.elapsedTime;
    const age = state.clock.elapsedTime - born.current;
    const k = still ? 1 : 1 - Math.exp(-delta * 7);
    for (let i = 0; i < n; i++) {
      const started = still || age > i * 0.035;
      const goal = started ? targets[i] : 0;
      const h = (heights.current[i] ?? 0) + (goal - (heights.current[i] ?? 0)) * k;
      heights.current[i] = h;
      const x = i - (n - 1) / 2;
      const mesh = bodies.current[i];
      const cap = caps.current[i];
      const mirror = mirrors.current[i];
      if (mesh) {
        mesh.position.set(x, h / 2, 0);
        mesh.scale.set(1, Math.max(h, 0.001), 1);
        const material = mesh.material as THREE.MeshStandardMaterial;
        const on = i === selected;
        material.color.lerp(on ? accent : i === active ? lit : body, 0.2);
        material.emissive.lerp(on ? accent : body, 0.2);
        material.emissiveIntensity = on ? 0.55 : 0.12;
      }
      if (cap) cap.position.set(x, h + 0.035, 0);
      if (mirror) {
        mirror.position.set(x, -h / 2 - 0.02, 0);
        mirror.scale.set(1, Math.max(h, 0.001), 1);
      }
    }

    // Camera: fit the row to the canvas width, then drift a little with the pointer.
    const aspect = size.width / size.height;
    const fov = (camera as THREE.PerspectiveCamera).fov * (Math.PI / 180);
    const distance = ((n / 2 + 1.4) / (Math.tan(fov / 2) * aspect)) * 0.86 + 1.5;
    const yaw = 0.2 + (still ? 0 : pointer.x * 0.07);
    const lift = 0.2 + (still ? 0 : pointer.y * 0.035);
    const goal = new THREE.Vector3(Math.sin(yaw) * distance, 2.3 + Math.sin(lift) * distance * 0.55, Math.cos(yaw) * distance);
    camera.position.lerp(goal, still ? 1 : 0.06);
    camera.lookAt(n * 0.035, 2.2, 0);
  });

  return (
    <group>
      {values.map((_, i) => (
        <group key={i}>
          <mesh
            ref={(m) => {
              bodies.current[i] = m;
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              onHover(i);
              document.body.style.cursor = "pointer";
            }}
            onPointerOut={() => {
              onHover(null);
              document.body.style.cursor = "";
            }}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(i);
            }}
          >
            <boxGeometry args={[BAR, 1, BAR]} />
            <meshStandardMaterial color={palette.body} metalness={0.35} roughness={0.38} />
          </mesh>
          <mesh
            ref={(m) => {
              caps.current[i] = m;
            }}
          >
            <boxGeometry args={[BAR, 0.07, BAR]} />
            <meshStandardMaterial color={palette.accent} emissive={palette.accent} emissiveIntensity={0.9} />
          </mesh>
          <mesh
            ref={(m) => {
              mirrors.current[i] = m;
            }}
          >
            <boxGeometry args={[BAR, 1, BAR]} />
            <meshBasicMaterial color={i === selected ? palette.accent : palette.text} transparent opacity={i === selected ? 0.16 : 0.035} />
          </mesh>
        </group>
      ))}
      <ambientLight intensity={1.6} />
      <directionalLight position={[6, 9, 8]} intensity={3.2} />
      <directionalLight position={[-8, 4, -3]} intensity={0.8} color={palette.accent} />
      <pointLight position={[selected - (n - 1) / 2, targets[selected] + 1.2, 1.5]} intensity={18} distance={9} color={palette.accent} />
    </group>
  );
}

/** The MRR series as a lit 3D bar field. Purely an enhancement: the SVG chart underneath stays the source of truth. */
export default function Revenue3D({ onReady, ...props }: Revenue3DProps) {
  const host = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [palette, setPalette] = useState<Palette>(() => readPalette());
  const still = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);

  useEffect(() => {
    const update = () => setPalette(readPalette());
    window.addEventListener("themechange", update);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    if (host.current) observer.observe(host.current);
    return () => {
      window.removeEventListener("themechange", update);
      observer.disconnect();
      document.body.style.cursor = "";
    };
  }, []);

  return (
    <div ref={host} className="absolute inset-0" aria-hidden="true">
      <Canvas
        dpr={[1, 1.75]}
        frameloop={visible ? "always" : "never"}
        camera={{ fov: 30, near: 0.1, far: 200, position: [6, 6, 30] }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        onCreated={onReady}
      >
        <Bars {...props} palette={palette} still={still} />
      </Canvas>
    </div>
  );
}
