import { useEffect, useRef } from "react";
import * as THREE from "three";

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
    scene.background = new THREE.Color(0x000008);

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
    scene.add(new THREE.Points(starsGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.3 })));

    // LUNE — couleur réaliste (blanc argenté légèrement chaud), le violet reste dans l'ambiance
    // autour (atmosphère + anneau ci-dessous), pas sur l'astre lui-même.
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(12, 64, 64),
      new THREE.MeshPhongMaterial({ color: 0xE8E4D8, emissive: 0x2a2620, shininess: 25 })
    );
    scene.add(moon);

    // ATMOSPHÈRE
    const atmos = new THREE.Mesh(
      new THREE.SphereGeometry(13.5, 64, 64),
      new THREE.MeshPhongMaterial({ color: 0x9B59B6, transparent: true, opacity: 0.12, side: THREE.FrontSide })
    );
    scene.add(atmos);

    // ANNEAU
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(17, 0.25, 16, 100),
      new THREE.MeshBasicMaterial({ color: 0x9B59B6, transparent: true, opacity: 0.35 })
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
    const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0xB39DDB, size: 0.12, transparent: true, opacity: 0.7 }));
    scene.add(particles);

    // LUMIÈRES
    scene.add(new THREE.AmbientLight(0x7B2FBE, 0.5));
    const light1 = new THREE.PointLight(0x9B59B6, 2, 100);
    light1.position.set(30, 30, 30);
    scene.add(light1);
    const light2 = new THREE.PointLight(0xffffff, 1, 100);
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
    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(rafId);
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
      renderer.dispose();
    };
  }, []);

  return <div ref={mountRef} style={{ position: "fixed", inset: 0, zIndex: 0 }} />;
}
