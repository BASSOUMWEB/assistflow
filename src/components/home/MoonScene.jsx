import { useEffect, useRef } from "react";
import * as THREE from "three";
import { THEME_EVENT } from "../../hooks/useTheme.js";

// Couleurs de la scène 3D selon le thème (la scène n'est pas du CSS : elle ne lit pas les jetons).
// Blanc : fond blanc, lune argentée, anneau bleu électrique, halo cyan. Sombre : fond #0A0A0A,
// lune blanche, anneau et halo cyan. Palette bleu / cyan uniquement.
const PALETTES = {
  light: {
    background: 0xffffff, star: 0x9db0d0, moon: 0xdde4f0, moonEmissive: 0x0b1220, atmosphere: 0x00c2e0,
    ring: 0x1f4fff, particles: 0x00c2e0, ambient: 0xffffff, ambientIntensity: 1.1, key: 0x1f4fff, fill: 0x00c2e0,
  },
  dark: {
    background: 0x0a0a0a, star: 0xffffff, moon: 0xf1f3f7, moonEmissive: 0x20242c, atmosphere: 0x22d3ee,
    ring: 0x22d3ee, particles: 0x7fe7f5, ambient: 0x9fb8ff, ambientIntensity: 0.5, key: 0x22d3ee, fill: 0xffffff,
  },
};
const currentPalette = () => PALETTES[document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light"];

// Fond 3D plein écran (lune, anneau, étoiles) et « voyage » de la caméra. Code copié tel quel de
// l'ancienne App.jsx ; la seule différence est que la fin du voyage appelle `onArrived` au lieu de
// modifier directement l'état de la page. Nettoyage au démontage conservé (animation, rendu, canvas).
export default function MoonScene({ onArrived }) {
  const mountRef = useRef(null);
  // Toujours la dernière version du rappel, sans relancer la scène (l'effet ne tourne qu'une fois).
  const onArrivedRef = useRef(onArrived);
  onArrivedRef.current = onArrived;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const scene = new THREE.Scene();
    const palette = currentPalette();
    scene.background = new THREE.Color(palette.background);

    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 80;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    mount.appendChild(renderer.domElement);

    // ÉTOILES
    const starsGeo = new THREE.BufferGeometry();
    const pos = new Float32Array(6000);
    for (let i = 0; i < 6000; i++) pos[i] = (Math.random() - 0.5) * 400;
    starsGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const stars = new THREE.Points(starsGeo, new THREE.PointsMaterial({ color: palette.star, size: 0.3 }));
    scene.add(stars);

    // LUNE — blanc argenté ; l'atmosphère et l'anneau ci-dessous portent le bleu / cyan.
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(12, 64, 64),
      new THREE.MeshPhongMaterial({ color: palette.moon, emissive: palette.moonEmissive, shininess: 25 })
    );
    scene.add(moon);

    // ATMOSPHÈRE
    const atmos = new THREE.Mesh(
      new THREE.SphereGeometry(13.5, 64, 64),
      new THREE.MeshPhongMaterial({ color: palette.atmosphere, transparent: true, opacity: 0.12, side: THREE.FrontSide })
    );
    scene.add(atmos);

    // ANNEAU
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(17, 0.25, 16, 100),
      new THREE.MeshBasicMaterial({ color: palette.ring, transparent: true, opacity: 0.35 })
    );
    ring.rotation.x = Math.PI / 3;
    scene.add(ring);

    // PARTICULES
    const pGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(1500);
    for (let i = 0; i < 500; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 14 + Math.random() * 12;
      pPos[i * 3] = Math.cos(a) * r;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 25;
      pPos[i * 3 + 2] = Math.sin(a) * r;
    }
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: palette.particles, size: 0.12, transparent: true, opacity: 0.7 }));
    scene.add(particles);

    // LUMIÈRES
    const ambient = new THREE.AmbientLight(palette.ambient, palette.ambientIntensity);
    scene.add(ambient);
    const light1 = new THREE.PointLight(palette.key, 2, 100);
    light1.position.set(30, 30, 30);
    scene.add(light1);
    const light2 = new THREE.PointLight(palette.fill, 1, 100);
    light2.position.set(-20, -20, 20);
    scene.add(light2);

    let cameraZ = 80;
    let entered = false;
    let t = 0;
    let rafId;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      t += 0.01;
      moon.rotation.y += 0.003;
      atmos.rotation.y -= 0.001;
      ring.rotation.z += 0.002;
      particles.rotation.y += 0.001;
      moon.position.y = Math.sin(t) * 0.5;

      if (cameraZ > 0) {
        const speed = cameraZ > 20 ? 0.5 : cameraZ > 5 ? 0.2 : 0.08;
        cameraZ -= speed;
        camera.position.z = cameraZ;
        if (cameraZ <= 0 && !entered) {
          entered = true;
          // Une fois « entré » dans la lune, la caméra est à l'intérieur de l'anneau : il traverserait
          // l'écran en bande colorée derrière le contenu. On le masque, avec l'atmosphère.
          ring.visible = false;
          atmos.visible = false;
          onArrivedRef.current();
        }
      }

      renderer.render(scene, camera);
    };
    animate();

    const resize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener("resize", resize);

    // Le thème peut changer pendant que la scène tourne (réglage ou autre onglet de la page).
    const onThemeChange = () => {
      const p = currentPalette();
      scene.background.set(p.background);
      stars.material.color.set(p.star);
      moon.material.color.set(p.moon);
      moon.material.emissive.set(p.moonEmissive);
      atmos.material.color.set(p.atmosphere);
      ring.material.color.set(p.ring);
      particles.material.color.set(p.particles);
      ambient.color.set(p.ambient);
      ambient.intensity = p.ambientIntensity;
      light1.color.set(p.key);
      light2.color.set(p.fill);
    };
    window.addEventListener(THEME_EVENT, onThemeChange);
    return () => {
      window.removeEventListener(THEME_EVENT, onThemeChange);
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(rafId);
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
      renderer.dispose();
    };
  }, []);

  return <div ref={mountRef} style={{ position: "fixed", inset: 0, zIndex: 0 }} />;
}
