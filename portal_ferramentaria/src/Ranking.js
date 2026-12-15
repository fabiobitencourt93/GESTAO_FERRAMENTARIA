import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import * as THREE from 'three';
import {
  Trophy, LayoutGrid, Package, LogOut, Award, Crown,
  Camera, Search, X, Wrench, Zap
} from 'lucide-react';

function Ranking() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const threeContainerRef = useRef(null);
  const canvas2DRef = useRef(null);

  const [ranking, setRanking] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [salvandoFoto, setSalvandoFoto] = useState(false);

  // Interatividade: Busca, Filtro e Modal de Detalhes
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState('todos'); // 'todos' | 'top3' | 'ativos'
  const [alunoSelecionado, setAlunoSelecionado] = useState(null);

  const sessao = JSON.parse(localStorage.getItem('sessao_ferramentaria') || '{}');
  const meuId = sessao?.usuario?.id;

  const carregarRanking = () => {
    axios.get('https://gestao-ferramentaria.onrender.com/api/ranking')
      .then(res => {
        setRanking(res.data);
        setCarregando(false);
      })
      .catch(err => {
        console.error(err);
        setCarregando(false);
      });
  };

  useEffect(() => {
    carregarRanking();
    const intervalo = setInterval(carregarRanking, 30000);
    return () => clearInterval(intervalo);
  }, []);

  // =========================================================================
  // MOTOR HÍBRIDO 3D (THREE.JS PBR) + 2D (OPTICAL FLARES & MICRO-PARTÍCULAS)
  // =========================================================================
  useEffect(() => {
    const container3D = threeContainerRef.current;
    const canvas2D = canvas2DRef.current;
    if (!container3D || !canvas2D) return;

    let width = window.innerWidth;
    let height = window.innerHeight;

    // -----------------------------------------------------------------------
    // 1. CONFIGURAÇÃO DA CENA 3D (THREE.JS)
    // -----------------------------------------------------------------------
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x05070b, 0.055);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(4.8, 3.4, 5.6);
    camera.lookAt(0, 0.3, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    container3D.appendChild(renderer.domElement);

    // Textura procedural de aço escovado (Bump + Roughness)
    const criarTexturaAcoEscovado = () => {
      const texCanvas = document.createElement('canvas');
      texCanvas.width = 512;
      texCanvas.height = 512;
      const tCtx = texCanvas.getContext('2d');
      tCtx.fillStyle = '#808080';
      tCtx.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y++) {
        const val = 105 + Math.floor(Math.random() * 50);
        tCtx.fillStyle = `rgb(${val},${val},${val})`;
        tCtx.fillRect(0, y, 512, 1);
      }
      for (let i = 0; i < 600; i++) {
        tCtx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.09)';
        tCtx.fillRect(Math.random() * 512, Math.random() * 512, 40 + Math.random() * 140, 1);
      }
      const texture = new THREE.CanvasTexture(texCanvas);
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(3, 3);
      return texture;
    };

    const brushedTexture = criarTexturaAcoEscovado();

    // Iluminação Industrial Realista
    const ambientLight = new THREE.AmbientLight(0x1e293b, 1.4);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0x93c5fd, 2.2);
    keyLight.position.set(6, 10, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xf97316, 1.3);
    rimLight.position.set(-6, 4, -5);
    scene.add(rimLight);

    // Luz dinâmica da ponta da ferramenta (faíscas e arcos iluminam o aço em tempo real)
    const cuttingLight = new THREE.PointLight(0xff7b00, 3.5, 9);
    cuttingLight.position.set(0, 0.35, 0);
    scene.add(cuttingLight);

    const arcLight = new THREE.PointLight(0x38bdf8, 0, 14);
    arcLight.position.set(0, 1.2, 0);
    scene.add(arcLight);

    // Mesa T-Slot da Fresadora CNC
    const mesaMat = new THREE.MeshStandardMaterial({
      color: 0x18202c,
      metalness: 0.88,
      roughness: 0.32,
      bumpMap: brushedTexture,
      bumpScale: 0.015
    });
    const mesa = new THREE.Mesh(new THREE.BoxGeometry(14, 0.5, 10), mesaMat);
    mesa.position.y = -0.75;
    scene.add(mesa);

    // Ranhuras T-Slot na mesa
    const slotMat = new THREE.MeshStandardMaterial({ color: 0x070a10, metalness: 0.6, roughness: 0.7 });
    for (let z = -3.6; z <= 3.6; z += 1.8) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(14.02, 0.08, 0.22), slotMat);
      slot.position.set(0, -0.48, z);
      scene.add(slot);
    }

    // Bloco de Aço Usinado (Matriz / Molde)
    const acoMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.94,
      roughness: 0.22,
      bumpMap: brushedTexture,
      bumpScale: 0.02,
      roughnessMap: brushedTexture
    });
    const bloco = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.9, 3.2), acoMat);
    bloco.position.y = -0.05;
    scene.add(bloco);

    // Cavidade usinada escurecida no topo do bloco
    const cavidadeMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      metalness: 0.92,
      roughness: 0.16,
      bumpMap: brushedTexture,
      bumpScale: 0.01
    });
    const cavidade = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 2.0), cavidadeMat);
    cavidade.position.y = 0.39;
    scene.add(cavidade);

    // Conjunto Spindle + Cone BT40 + Fresa Helicoidal de Metal Duro (TiAlN)
    const spindleGroup = new THREE.Group();
    spindleGroup.position.set(0, 0.42, 0);
    scene.add(spindleGroup);

    const holderMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.92,
      roughness: 0.24
    });

    // Cone e pinça ER32
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.46, 1.3, 32), holderMat);
    cone.position.y = 2.45;
    spindleGroup.add(cone);

    const porca = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.55, 6), holderMat);
    porca.position.y = 1.6;
    spindleGroup.add(porca);

    // Corpo da Fresa (Revestimento TiAlN bronze/grafite)
    const fresaMat = new THREE.MeshStandardMaterial({
      color: 0xb48a5a,
      emissive: 0x291505,
      emissiveIntensity: 0.35,
      metalness: 0.96,
      roughness: 0.16
    });

    const fresaCore = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 1.45, 24), fresaMat);
    fresaCore.position.y = 0.72;
    spindleGroup.add(fresaCore);

    // 4 Hélices cortantes 3D reais ao redor da fresa
    const fluteMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.98,
      roughness: 0.12
    });

    for (let f = 0; f < 4; f++) {
      const pontosHelice = [];
      const offsetAngulo = (f * Math.PI) / 2;
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const y = t * 1.25;
        const ang = offsetAngulo + t * Math.PI * 2.2;
        pontosHelice.push(new THREE.Vector3(Math.cos(ang) * 0.21, y, Math.sin(ang) * 0.21));
      }
      const curva = new THREE.CatmullRomCurve3(pontosHelice);
      const fluteGeo = new THREE.TubeGeometry(curva, 24, 0.035, 8, false);
      const fluteMesh = new THREE.Mesh(fluteGeo, fluteMat);
      spindleGroup.add(fluteMesh);
    }

    // -----------------------------------------------------------------------
    // PARTÍCULAS 3D: FAÍSCAS INCANDESCENTES COM COLISÃO NA MESA E CAVACOS 3D
    // -----------------------------------------------------------------------
    const MAX_SPARKS_3D = 160;
    const sparkGeo = new THREE.BufferGeometry();
    const sparkPositions = new Float32Array(MAX_SPARKS_3D * 6); // 2 vértices por rastro
    const sparkColors = new Float32Array(MAX_SPARKS_3D * 6);
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
    sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkColors, 3));

    const sparkMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending
    });
    const sparkLines = new THREE.LineSegments(sparkGeo, sparkMat);
    scene.add(sparkLines);

    const sparksData = Array.from({ length: MAX_SPARKS_3D }, () => ({
      x: 0, y: -10, z: 0,
      vx: 0, vy: 0, vz: 0,
      life: 0, maxLife: 1
    }));
    let sparkCursor = 0;

    const spawnSparks3D = (ox, oy, oz, count = 14) => {
      for (let i = 0; i < count; i++) {
        const s = sparksData[sparkCursor];
        sparkCursor = (sparkCursor + 1) % MAX_SPARKS_3D;
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.06 + Math.random() * 0.16;
        s.x = ox + (Math.random() - 0.5) * 0.15;
        s.y = oy + 0.04;
        s.z = oz + (Math.random() - 0.5) * 0.15;
        s.vx = Math.cos(angle) * speed;
        s.vy = 0.05 + Math.random() * 0.14;
        s.vz = Math.sin(angle) * speed;
        s.life = 0;
        s.maxLife = 22 + Math.floor(Math.random() * 28);
      }
    };

    // InstancedMesh 3D de Cavacos Metálicos Curvos
    const CHIP_COUNT = 45;
    const chipCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.08, 0, 0),
      new THREE.Vector3(-0.04, 0.06, 0.03),
      new THREE.Vector3(0.04, 0.05, -0.02),
      new THREE.Vector3(0.08, -0.02, 0.02)
    ]);
    const chipGeo = new THREE.TubeGeometry(chipCurve, 8, 0.016, 5, false);
    const chipMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.96,
      roughness: 0.2
    });
    const chipsMesh = new THREE.InstancedMesh(chipGeo, chipMat, CHIP_COUNT);
    scene.add(chipsMesh);

    const dummy = new THREE.Object3D();
    const chipsData = Array.from({ length: CHIP_COUNT }, () => ({
      x: (Math.random() - 0.5) * 4,
      y: 0.45 + Math.random() * 2.5,
      z: (Math.random() - 0.5) * 3,
      vx: (Math.random() - 0.5) * 0.03,
      vy: -(0.012 + Math.random() * 0.02),
      vz: (Math.random() - 0.5) * 0.03,
      rx: Math.random() * Math.PI,
      ry: Math.random() * Math.PI,
      rz: Math.random() * Math.PI,
      vrx: (Math.random() - 0.5) * 0.12,
      vry: (Math.random() - 0.5) * 0.12
    }));

    // Raio 3D de Eletroerosão / Arco Voltaico
    const ARC_SEGMENTS = 16;
    const arcGeo = new THREE.BufferGeometry();
    const arcPositions = new Float32Array((ARC_SEGMENTS + 1) * 3);
    arcGeo.setAttribute('position', new THREE.BufferAttribute(arcPositions, 3));
    const arcMat = new THREE.LineBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending
    });
    const arcLine = new THREE.Line(arcGeo, arcMat);
    scene.add(arcLine);

    // -----------------------------------------------------------------------
    // 2. CAMADA 2D ÓPTICA (LENS FLARE, CLARÕES E BRILHO DE CÂMERA)
    // -----------------------------------------------------------------------
    const ctx2D = canvas2D.getContext('2d');
    canvas2D.width = width;
    canvas2D.height = height;

    let flash2D = { alpha: 0, x: width * 0.5, y: height * 0.45, color: '56, 189, 248' };
    const ember2D = Array.from({ length: 32 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1 + Math.random() * 2.2,
      vx: (Math.random() - 0.5) * 0.6,
      vy: -(0.3 + Math.random() * 0.9),
      alpha: 0.2 + Math.random() * 0.6,
      hot: Math.random() > 0.35
    }));

    const triggerElectricArc = (tx, ty, tz) => {
      const startX = tx + (Math.random() - 0.5) * 1.4;
      const startY = ty + 2.4;
      const startZ = tz + (Math.random() - 0.5) * 1.4;

      const posAttr = arcLine.geometry.attributes.position;
      for (let i = 0; i <= ARC_SEGMENTS; i++) {
        const t = i / ARC_SEGMENTS;
        const jitter = i === 0 || i === ARC_SEGMENTS ? 0 : 0.28;
        posAttr.setXYZ(
          i,
          startX + (tx - startX) * t + (Math.random() - 0.5) * jitter,
          startY + (ty - startY) * t + (Math.random() - 0.5) * jitter,
          startZ + (tz - startZ) * t + (Math.random() - 0.5) * jitter
        );
      }
      posAttr.needsUpdate = true;

      const isWarm = Math.random() > 0.6;
      arcMat.color.setHex(isWarm ? 0xfef08a : 0x38bdf8);
      arcMat.opacity = 1;

      arcLight.color.setHex(isWarm ? 0xfbbf24 : 0x38bdf8);
      arcLight.position.set(tx, ty + 0.5, tz);
      arcLight.intensity = 9;

      // Projeta ponto 3D para a tela 2D para gerar o clarão óptico exato
      const proj = new THREE.Vector3(tx, ty, tz).project(camera);
      flash2D = {
        alpha: 0.35,
        x: (proj.x * 0.5 + 0.5) * width,
        y: (-(proj.y * 0.5) + 0.5) * height,
        color: isWarm ? '251, 191, 36' : '56, 189, 248'
      };

      spawnSparks3D(tx, ty, tz, 28);
    };

    // -----------------------------------------------------------------------
    // 3. LOOP DE ANIMAÇÃO SINCRONIZADO (60 FPS)
    // -----------------------------------------------------------------------
    let animId;
    let tick = 0;

    const animate = () => {
      tick++;
      const time = tick * 0.016;

      // Movimento de interpolação CNC no bolso da matriz
      const toolX = Math.sin(time * 0.85) * 1.15;
      const toolZ = Math.cos(time * 0.6) * 0.68;
      spindleGroup.position.x = toolX;
      spindleGroup.position.z = toolZ;
      spindleGroup.rotation.y += 0.32; // Alta rotação do spindle

      // Câmera orbital suave
      camera.position.x = 4.6 + Math.sin(time * 0.18) * 0.9;
      camera.position.y = 3.2 + Math.cos(time * 0.22) * 0.35;
      camera.lookAt(0, 0.25, 0);

      // Luz da zona de corte oscilando
      cuttingLight.position.set(toolX, 0.52, toolZ);
      cuttingLight.intensity = 2.8 + Math.sin(tick * 0.9) * 1.2 + Math.random() * 1.4;

      if (tick % 4 === 0) {
        spawnSparks3D(toolX, 0.42, toolZ, 5);
      }

      if (tick % 145 === 0 && Math.random() > 0.2) {
        triggerElectricArc(toolX, 0.42, toolZ);
      }

      // Atenuação do arco elétrico
      if (arcMat.opacity > 0.01) {
        arcMat.opacity *= 0.86;
        arcLight.intensity *= 0.84;
      } else {
        arcMat.opacity = 0;
        arcLight.intensity = 0;
      }

      // Atualiza faíscas 3D com física e quique no bloco de aço
      const sPos = sparkLines.geometry.attributes.position.array;
      const sCol = sparkLines.geometry.attributes.color.array;
      for (let i = 0; i < MAX_SPARKS_3D; i++) {
        const s = sparksData[i];
        const idx = i * 6;
        if (s.life < s.maxLife) {
          const prevX = s.x;
          const prevY = s.y;
          const prevZ = s.z;

          s.x += s.vx;
          s.y += s.vy;
          s.z += s.vz;
          s.vy -= 0.0085; // Gravidade
          s.life++;

          // Quique realista na superfície do bloco de aço (y = 0.41)
          if (s.y <= 0.41 && Math.abs(s.x) < 2.2 && Math.abs(s.z) < 1.6 && s.vy < 0) {
            s.y = 0.41;
            s.vy = -s.vy * 0.45;
            s.vx *= 0.8;
            s.vz *= 0.8;
          }

          const ratio = 1 - s.life / s.maxLife;
          sPos[idx] = prevX;
          sPos[idx + 1] = prevY;
          sPos[idx + 2] = prevZ;
          sPos[idx + 3] = s.x;
          sPos[idx + 4] = s.y;
          sPos[idx + 5] = s.z;

          // Transição térmica: branco-amarelo -> laranja -> vermelho
          const r = ratio;
          const g = ratio * ratio * 0.78;
          const b = ratio * ratio * ratio * 0.35;
          sCol[idx] = r;
          sCol[idx + 1] = g;
          sCol[idx + 2] = b;
          sCol[idx + 3] = r;
          sCol[idx + 4] = g;
          sCol[idx + 5] = b;
        } else {
          sPos[idx] = sPos[idx + 1] = sPos[idx + 2] = 0;
          sPos[idx + 3] = sPos[idx + 4] = sPos[idx + 5] = 0;
        }
      }
      sparkLines.geometry.attributes.position.needsUpdate = true;
      sparkLines.geometry.attributes.color.needsUpdate = true;

      // Atualiza cavacos metálicos 3D
      for (let i = 0; i < CHIP_COUNT; i++) {
        const c = chipsData[i];
        c.x += c.vx;
        c.y += c.vy;
        c.z += c.vz;
        c.rx += c.vrx;
        c.ry += c.vry;

        if (c.y < -0.45) {
          c.x = toolX + (Math.random() - 0.5) * 0.3;
          c.y = 0.48;
          c.z = toolZ + (Math.random() - 0.5) * 0.3;
          c.vx = (Math.random() - 0.5) * 0.045;
          c.vy = 0.02 + Math.random() * 0.03;
          c.vz = (Math.random() - 0.5) * 0.045;
        } else {
          c.vy -= 0.0012;
        }

        dummy.position.set(c.x, c.y, c.z);
        dummy.rotation.set(c.rx, c.ry, c.rz);
        dummy.updateMatrix();
        chipsMesh.setMatrixAt(i, dummy.matrix);
      }
      chipsMesh.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);

      // Renderiza camada 2D óptica (clarões + brasas flutuantes)
      ctx2D.clearRect(0, 0, width, height);
      ctx2D.globalCompositeOperation = 'lighter';

      if (flash2D.alpha > 0.005) {
        const grad = ctx2D.createRadialGradient(
          flash2D.x, flash2D.y, 4,
          flash2D.x, flash2D.y, Math.max(width, height) * 0.55
        );
        grad.addColorStop(0, `rgba(${flash2D.color}, ${flash2D.alpha})`);
        grad.addColorStop(0.35, `rgba(${flash2D.color}, ${flash2D.alpha * 0.35})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx2D.fillStyle = grad;
        ctx2D.fillRect(0, 0, width, height);

        // Feixe anamórfico horizontal do clarão
        const streak = ctx2D.createLinearGradient(flash2D.x - 240, flash2D.y, flash2D.x + 240, flash2D.y);
        streak.addColorStop(0, 'rgba(0,0,0,0)');
        streak.addColorStop(0.5, `rgba(${flash2D.color}, ${flash2D.alpha * 0.85})`);
        streak.addColorStop(1, 'rgba(0,0,0,0)');
        ctx2D.fillStyle = streak;
        ctx2D.fillRect(flash2D.x - 240, flash2D.y - 2, 480, 4);

        flash2D.alpha *= 0.88;
      }

      for (let i = 0; i < ember2D.length; i++) {
        const e = ember2D[i];
        e.x += e.vx + Math.sin(time + i) * 0.2;
        e.y += e.vy;
        if (e.y < -10) {
          e.y = height + 10;
          e.x = Math.random() * width;
        }
        ctx2D.beginPath();
        ctx2D.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx2D.fillStyle = e.hot
          ? `rgba(251, 146, 60, ${e.alpha * 0.55})`
          : `rgba(56, 189, 248, ${e.alpha * 0.45})`;
        ctx2D.fill();
      }

      animId = requestAnimationFrame(animate);
    };

    animate();

    const handleResize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
      canvas2D.width = width;
      canvas2D.height = height;
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      if (container3D.contains(renderer.domElement)) {
        container3D.removeChild(renderer.domElement);
      }
      brushedTexture.dispose();
      mesaMat.dispose();
      slotMat.dispose();
      acoMat.dispose();
      cavidadeMat.dispose();
      holderMat.dispose();
      fresaMat.dispose();
      fluteMat.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
      chipGeo.dispose();
      chipMat.dispose();
      arcGeo.dispose();
      arcMat.dispose();
      renderer.dispose();
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('sessao_ferramentaria');
    navigate('/login');
  };

  const handleTrocarFoto = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 2000000) {
      return alert('A imagem é muito pesada! Escolha uma foto de até 2MB.');
    }

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64 = reader.result;
      setSalvandoFoto(true);
      try {
        await axios.put(`https://gestao-ferramentaria.onrender.com/api/operadores/${meuId}/foto`, {
          foto: base64
        });
        setRanking(prev => prev.map(a => Number(a.id) === Number(meuId) ? { ...a, foto: base64 } : a));
      } catch (err) {
        alert('Erro ao salvar a foto de perfil.');
      } finally {
        setSalvandoFoto(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const getIniciais = (nome) => {
    if (!nome) return '?';
    const partes = nome.trim().split(' ');
    if (partes.length === 1) return partes[0].substring(0, 2).toUpperCase();
    return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
  };

  const renderAvatar = (aluno, tamanho = 48, bordaCor = '#334155') => {
    if (aluno?.foto) {
      return (
        <img
          src={aluno.foto}
          alt={aluno.nome}
          style={{
            width: `${tamanho}px`,
            height: `${tamanho}px`,
            borderRadius: '50%',
            objectFit: 'cover',
            border: `3px solid ${bordaCor}`,
            boxShadow: `0 0 18px ${bordaCor}66`,
            flexShrink: 0,
            backgroundColor: '#0F172A'
          }}
        />
      );
    }
    return (
      <div
        style={{
          width: `${tamanho}px`,
          height: `${tamanho}px`,
          borderRadius: '50%',
          background: 'linear-gradient(145deg, #1E293B 0%, #090D16 100%)',
          color: '#38BDF8',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          fontWeight: '800',
          fontSize: `${Math.round(tamanho * 0.36)}px`,
          border: `3px solid ${bordaCor}`,
          boxShadow: `0 0 18px ${bordaCor}55`,
          flexShrink: 0
        }}
      >
        {getIniciais(aluno?.nome)}
      </div>
    );
  };

  const minhaPosicao = ranking.findIndex(item => Number(item.id) === Number(meuId)) + 1;
  const meusDados = ranking.find(item => Number(item.id) === Number(meuId));
  const meuXp = Number(meusDados?.xp || 0);
  const meuNivel = Number(meusDados?.nivel || 1);
  const progressoNivel = meuXp % 100;

  const top1 = ranking[0];
  const top2 = ranking[1];
  const top3 = ranking[2];

  const rankingFiltrado = ranking
    .map((aluno, idx) => ({ ...aluno, posicaoReal: idx + 1 }))
    .filter(aluno => {
      if (filtro === 'top3' && aluno.posicaoReal > 3) return false;
      if (filtro === 'ativos' && !aluno.maquina_atual) return false;
      if (!busca.trim()) return true;
      const termo = busca.toLowerCase();
      return (
        aluno.nome?.toLowerCase().includes(termo) ||
        String(aluno.id).includes(termo)
      );
    });

  return (
    <div style={{ backgroundColor: '#05070B', minHeight: '100vh', color: '#F8FAFC', fontFamily: "'Inter', sans-serif", paddingBottom: '115px', position: 'relative', overflowX: 'hidden' }}>
      
      {/* CENA 3D WEBGL (FRESADORA, BLOCO DE AÇO, FAÍSCAS E ARCOS) */}
      <div
        ref={threeContainerRef}
        style={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 0
        }}
      />

      {/* CAMADA 2D ÓPTICA (CLARÕES ANAMÓRFICOS E PARTÍCULAS DE CALOR) */}
      <canvas
        ref={canvas2DRef}
        style={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 1
        }}
      />

      {/* VINHETA DE CONTRASTE PARA LEITURA DOS CARTÕES */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: 'radial-gradient(circle at 50% 42%, rgba(5, 7, 11, 0.18) 0%, rgba(5, 7, 11, 0.78) 100%)',
          pointerEvents: 'none',
          zIndex: 1
        }}
      />

      {/* CONTEÚDO PRINCIPAL */}
      <div style={{ position: 'relative', zIndex: 2 }}>
        
        {/* BARRA SUPERIOR */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px', maxWidth: '860px', margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ backgroundColor: 'rgba(255,255,255,0.92)', padding: '5px 10px', borderRadius: '10px', display: 'flex', alignItems: 'center' }}>
              <img src="/logo-cecdr.png" alt="CECDR" style={{ height: '26px', objectFit: 'contain' }} />
            </div>
            <div>
              <h1 style={{ fontSize: '20px', fontWeight: '800', color: '#F8FAFC', margin: 0, letterSpacing: '-0.3px', textShadow: '0 2px 10px rgba(0,0,0,0.8)' }}>
                Ranking de Usinagem
              </h1>
              <span style={{ fontSize: '12px', color: '#38BDF8', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Zap size={12} /> Ferramentaria CNC • Classificação Ao Vivo
              </span>
            </div>
          </div>
          <button
            onClick={handleLogout}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(8px)', border: '1px solid rgba(248, 113, 113, 0.4)', color: '#FCA5A5', padding: '8px 14px', borderRadius: '10px', fontWeight: '700', fontSize: '13px', cursor: 'pointer' }}
          >
            <LogOut size={16} /> Sair
          </button>
        </div>

        <div style={{ padding: '0 24px', maxWidth: '820px', margin: '0 auto' }}>

          {/* CARTÃO DE DESTAQUE DO ALUNO LOGADO */}
          {sessao.perfil === 'aluno' && meusDados && (
            <div
              style={{
                background: 'linear-gradient(135deg, rgba(11, 16, 27, 0.84) 0%, rgba(23, 32, 48, 0.78) 100%)',
                backdropFilter: 'blur(14px)',
                borderRadius: '20px',
                padding: '24px',
                marginBottom: '26px',
                border: '1px solid rgba(56, 189, 248, 0.45)',
                boxShadow: '0 14px 36px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255,255,255,0.08)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <div style={{ position: 'relative' }}>
                    {renderAvatar(meusDados, 70, '#38BDF8')}
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={salvandoFoto}
                      title="Alterar minha foto"
                      style={{ position: 'absolute', bottom: '-2px', right: '-2px', backgroundColor: '#0284C7', color: '#FFFFFF', border: '2px solid #0B101B', borderRadius: '50%', width: '28px', height: '28px', display: 'flex', justifyContent: 'center', alignItems: 'center', cursor: 'pointer', padding: 0 }}
                    >
                      <Camera size={14} />
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleTrocarFoto}
                      style={{ display: 'none' }}
                    />
                  </div>

                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                      <span style={{ backgroundColor: '#38BDF8', color: '#05070B', fontSize: '11px', fontWeight: '900', padding: '3px 10px', borderRadius: '999px' }}>
                        {minhaPosicao}º LUGAR
                      </span>
                      <span style={{ backgroundColor: 'rgba(250, 204, 21, 0.16)', border: '1px solid rgba(250, 204, 21, 0.45)', color: '#FDE047', fontSize: '11px', fontWeight: '800', padding: '2px 10px', borderRadius: '999px' }}>
                        NÍVEL {meuNivel}
                      </span>
                    </div>
                    <h2 style={{ margin: 0, fontSize: '20px', fontWeight: '800', color: '#F8FAFC' }}>{meusDados.nome}</h2>
                    <span style={{ fontSize: '12px', color: '#94A3B8' }}>
                      {salvandoFoto ? 'Salvando nova foto...' : 'Toque na câmera para atualizar sua foto'}
                    </span>
                  </div>
                </div>

                <div style={{ backgroundColor: 'rgba(5, 7, 11, 0.72)', padding: '12px 20px', borderRadius: '14px', textAlign: 'right', border: '1px solid rgba(250, 204, 21, 0.35)' }}>
                  <span style={{ display: 'block', fontSize: '11px', color: '#94A3B8', fontWeight: '700', textTransform: 'uppercase' }}>XP Acumulado</span>
                  <span style={{ fontSize: '26px', fontWeight: '900', color: '#FACC15', textShadow: '0 0 14px rgba(250, 204, 21, 0.45)' }}>{meuXp} XP</span>
                </div>
              </div>

              <div style={{ marginTop: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#CBD5E1', marginBottom: '6px', fontWeight: '600' }}>
                  <span>Progresso para o Nível {meuNivel + 1}</span>
                  <span style={{ color: '#38BDF8', fontWeight: '700' }}>{progressoNivel} / 100 XP</span>
                </div>
                <div style={{ width: '100%', height: '10px', backgroundColor: 'rgba(5, 7, 11, 0.85)', borderRadius: '999px', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.1)' }}>
                  <div style={{ width: `${progressoNivel}%`, height: '100%', background: 'linear-gradient(90deg, #0284C7 0%, #38BDF8 50%, #FACC15 100%)', borderRadius: '999px', transition: 'width 0.6s ease', boxShadow: '0 0 12px rgba(56, 189, 248, 0.7)' }} />
                </div>
              </div>
            </div>
          )}

          {/* PÓDIO TOP 3 (OURO, PRATA, BRONZE METÁLICOS) */}
          {!carregando && ranking.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.15fr 1fr', gap: '12px', alignItems: 'end', marginBottom: '28px' }}>
              
              {/* 2º LUGAR - PRATA */}
              {top2 ? (
                <div
                  onClick={() => setAlunoSelecionado({ ...top2, posicaoReal: 2 })}
                  style={{ cursor: 'pointer', backgroundColor: 'rgba(11, 16, 27, 0.76)', backdropFilter: 'blur(12px)', borderRadius: '16px', padding: '16px 12px', textAlign: 'center', border: '1.5px solid rgba(203, 213, 225, 0.55)', boxShadow: '0 8px 24px rgba(0, 0, 0, 0.55)' }}
                >
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', backgroundColor: 'rgba(148, 163, 184, 0.2)', color: '#E2E8F0', fontSize: '11px', fontWeight: '800', padding: '3px 10px', borderRadius: '999px', marginBottom: '10px' }}>
                    <Award size={14} color="#CBD5E1" /> 2º PRATA
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px' }}>
                    {renderAvatar(top2, 54, '#CBD5E1')}
                  </div>
                  <div style={{ fontWeight: '800', fontSize: '13px', color: '#F8FAFC', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {top2.nome}
                  </div>
                  <div style={{ fontSize: '11px', color: '#94A3B8', fontWeight: '600', marginTop: '2px' }}>Nível {top2.nivel}</div>
                  <div style={{ marginTop: '8px', backgroundColor: 'rgba(148, 163, 184, 0.16)', color: '#F1F5F9', fontWeight: '800', fontSize: '12px', padding: '4px 8px', borderRadius: '8px' }}>
                    {top2.xp} XP
                  </div>
                </div>
              ) : <div />}

              {/* 1º LUGAR - OURO */}
              {top1 ? (
                <div
                  onClick={() => setAlunoSelecionado({ ...top1, posicaoReal: 1 })}
                  style={{ cursor: 'pointer', background: 'linear-gradient(180deg, rgba(234, 179, 8, 0.22) 0%, rgba(11, 16, 27, 0.85) 100%)', backdropFilter: 'blur(14px)', borderRadius: '18px', padding: '20px 12px', textAlign: 'center', border: '2px solid rgba(250, 204, 21, 0.8)', boxShadow: '0 12px 32px rgba(234, 179, 8, 0.25)' }}
                >
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', backgroundColor: 'rgba(250, 204, 21, 0.24)', color: '#FEF08A', fontSize: '11px', fontWeight: '900', padding: '4px 12px', borderRadius: '999px', marginBottom: '10px' }}>
                    <Crown size={15} color="#FACC15" /> 1º OURO
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '10px' }}>
                    {renderAvatar(top1, 68, '#FACC15')}
                  </div>
                  <div style={{ fontWeight: '900', fontSize: '15px', color: '#FFFFFF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {top1.nome}
                  </div>
                  <div style={{ fontSize: '12px', color: '#FDE047', fontWeight: '700', marginTop: '2px' }}>Nível {top1.nivel}</div>
                  <div style={{ marginTop: '10px', backgroundColor: 'rgba(250, 204, 21, 0.22)', border: '1px solid rgba(250, 204, 21, 0.45)', color: '#FEF08A', fontWeight: '900', fontSize: '14px', padding: '6px 10px', borderRadius: '10px' }}>
                    {top1.xp} XP
                  </div>
                </div>
              ) : <div />}

              {/* 3º LUGAR - BRONZE */}
              {top3 ? (
                <div
                  onClick={() => setAlunoSelecionado({ ...top3, posicaoReal: 3 })}
                  style={{ cursor: 'pointer', backgroundColor: 'rgba(11, 16, 27, 0.76)', backdropFilter: 'blur(12px)', borderRadius: '16px', padding: '16px 12px', textAlign: 'center', border: '1.5px solid rgba(217, 119, 6, 0.65)', boxShadow: '0 8px 24px rgba(0, 0, 0, 0.55)' }}
                >
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', backgroundColor: 'rgba(217, 119, 6, 0.22)', color: '#FDBA74', fontSize: '11px', fontWeight: '800', padding: '3px 10px', borderRadius: '999px', marginBottom: '10px' }}>
                    <Award size={14} color="#F59E0B" /> 3º BRONZE
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px' }}>
                    {renderAvatar(top3, 54, '#D97706')}
                  </div>
                  <div style={{ fontWeight: '800', fontSize: '13px', color: '#F8FAFC', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {top3.nome}
                  </div>
                  <div style={{ fontSize: '11px', color: '#94A3B8', fontWeight: '600', marginTop: '2px' }}>Nível {top3.nivel}</div>
                  <div style={{ marginTop: '8px', backgroundColor: 'rgba(217, 119, 6, 0.2)', color: '#FDBA74', fontWeight: '800', fontSize: '12px', padding: '4px 8px', borderRadius: '8px' }}>
                    {top3.xp} XP
                  </div>
                </div>
              ) : <div />}

            </div>
          )}

          {/* BARRA DE BUSCA E FILTROS INTERATIVOS */}
          <div style={{ display: 'flex', gap: '10px', marginBottom: '16px', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: '200px', display: 'flex', alignItems: 'center', backgroundColor: 'rgba(11, 16, 27, 0.78)', backdropFilter: 'blur(10px)', border: '1px solid rgba(51, 65, 85, 0.7)', borderRadius: '10px', padding: '10px 14px' }}>
              <Search size={16} color="#64748B" style={{ marginRight: '8px' }} />
              <input
                type="text"
                placeholder="Buscar colega por nome ou crachá..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                style={{ border: 'none', outline: 'none', width: '100%', fontSize: '13px', color: '#F8FAFC', backgroundColor: 'transparent' }}
              />
            </div>

            <div style={{ display: 'flex', gap: '6px' }}>
              {[
                { id: 'todos', label: 'Todos' },
                { id: 'top3', label: 'Top 3' },
                { id: 'ativos', label: 'Na Máquina' }
              ].map(btn => (
                <button
                  key={btn.id}
                  onClick={() => setFiltro(btn.id)}
                  style={{
                    padding: '10px 14px',
                    borderRadius: '10px',
                    backdropFilter: 'blur(10px)',
                    border: filtro === btn.id ? '1px solid #38BDF8' : '1px solid rgba(51, 65, 85, 0.7)',
                    backgroundColor: filtro === btn.id ? 'rgba(56, 189, 248, 0.2)' : 'rgba(11, 16, 27, 0.78)',
                    color: filtro === btn.id ? '#38BDF8' : '#94A3B8',
                    fontSize: '12px',
                    fontWeight: '700',
                    cursor: 'pointer'
                  }}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>

          {/* LISTA COMPLETA DO RANKING */}
          <div style={{ backgroundColor: 'rgba(11, 16, 27, 0.72)', backdropFilter: 'blur(14px)', padding: '16px', borderRadius: '16px', border: '1px solid rgba(51, 65, 85, 0.65)', boxShadow: '0 10px 32px rgba(0, 0, 0, 0.6)' }}>
            {carregando ? (
              <p style={{ textAlign: 'center', color: '#94A3B8', padding: '24px 0' }}>Carregando classificação...</p>
            ) : rankingFiltrado.length === 0 ? (
              <p style={{ textAlign: 'center', color: '#94A3B8', padding: '24px 0' }}>Nenhum aluno encontrado para este filtro.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {rankingFiltrado.map((aluno) => {
                  const pos = aluno.posicaoReal;
                  const souEu = Number(aluno.id) === Number(meuId);
                  const xp = Number(aluno.xp || 0);
                  const nivel = Number(aluno.nivel || 1);
                  const barraNivel = xp % 100;

                  const corBorda = pos === 1 ? '#FACC15' : pos === 2 ? '#CBD5E1' : pos === 3 ? '#D97706' : souEu ? '#38BDF8' : '#334155';

                  return (
                    <div
                      key={aluno.id}
                      onClick={() => setAlunoSelecionado(aluno)}
                      style={{
                        cursor: 'pointer',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '14px 16px',
                        borderRadius: '12px',
                        backgroundColor: souEu ? 'rgba(56, 189, 248, 0.14)' : 'rgba(23, 32, 48, 0.52)',
                        border: souEu ? '1.5px solid #38BDF8' : '1px solid rgba(51, 65, 85, 0.6)',
                        gap: '12px'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
                        <div style={{ width: '32px', textAlign: 'center', fontWeight: '900', fontSize: '15px', color: pos <= 3 ? corBorda : '#94A3B8', flexShrink: 0 }}>
                          {pos === 1 ? <Crown size={22} color="#FACC15" /> : pos <= 3 ? <Award size={22} color={corBorda} /> : `${pos}º`}
                        </div>

                        {renderAvatar(aluno, 46, corBorda)}

                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <span style={{ fontWeight: '700', color: '#F8FAFC', fontSize: '15px' }}>
                              {aluno.nome}
                            </span>
                            {souEu && (
                              <span style={{ fontSize: '10px', backgroundColor: '#38BDF8', color: '#05070B', padding: '2px 6px', borderRadius: '6px', fontWeight: '900' }}>
                                VOCÊ
                              </span>
                            )}
                            <span style={{ fontSize: '11px', backgroundColor: 'rgba(5, 7, 11, 0.75)', color: '#CBD5E1', padding: '2px 7px', borderRadius: '6px', fontWeight: '700', border: '1px solid #334155' }}>
                              Nv. {nivel}
                            </span>
                            {aluno.maquina_atual && (
                              <span style={{ fontSize: '10px', backgroundColor: 'rgba(16, 185, 129, 0.2)', border: '1px solid rgba(52, 211, 153, 0.45)', color: '#6EE7B7', padding: '2px 7px', borderRadius: '6px', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                <Wrench size={10} /> {aluno.maquina_atual}
                              </span>
                            )}
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px' }}>
                            <div style={{ flex: 1, maxWidth: '160px', height: '5px', backgroundColor: 'rgba(5, 7, 11, 0.85)', borderRadius: '999px', overflow: 'hidden' }}>
                              <div style={{ width: `${barraNivel}%`, height: '100%', backgroundColor: pos === 1 ? '#FACC15' : '#38BDF8' }} />
                            </div>
                            <span style={{ fontSize: '11px', color: '#64748B', fontWeight: '600' }}>#{aluno.id}</span>
                          </div>
                        </div>
                      </div>

                      <div style={{ backgroundColor: pos === 1 ? 'rgba(250, 204, 21, 0.22)' : 'rgba(245, 158, 11, 0.16)', border: '1px solid rgba(250, 204, 21, 0.35)', color: '#FDE047', padding: '6px 12px', borderRadius: '20px', fontWeight: '800', fontSize: '13px', flexShrink: 0 }}>
                        {xp} XP
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MODAL INTERATIVO DE PERFIL DO ALUNO */}
      {alunoSelecionado && (
        <div
          onClick={() => setAlunoSelecionado(null)}
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(2, 6, 23, 0.82)', backdropFilter: 'blur(8px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 9999, padding: '16px', boxSizing: 'border-box' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ backgroundColor: '#0B101B', border: '1px solid #334155', borderRadius: '20px', padding: '24px', width: '100%', maxWidth: '380px', boxShadow: '0 24px 48px rgba(0,0,0,0.75)', textAlign: 'center', position: 'relative', color: '#F8FAFC' }}
          >
            <button
              onClick={() => setAlunoSelecionado(null)}
              style={{ position: 'absolute', top: '16px', right: '16px', background: 'none', border: 'none', color: '#94A3B8', cursor: 'pointer' }}
            >
              <X size={22} />
            </button>

            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '12px' }}>
              {renderAvatar(
                alunoSelecionado,
                84,
                alunoSelecionado.posicaoReal === 1 ? '#FACC15' : alunoSelecionado.posicaoReal === 2 ? '#CBD5E1' : alunoSelecionado.posicaoReal === 3 ? '#D97706' : '#38BDF8'
              )}
            </div>

            <span style={{ backgroundColor: '#1E293B', color: '#38BDF8', fontSize: '11px', fontWeight: '800', padding: '4px 10px', borderRadius: '999px', border: '1px solid #334155' }}>
              {alunoSelecionado.posicaoReal}º LUGAR • CRACHÁ #{alunoSelecionado.id}
            </span>

            <h3 style={{ margin: '10px 0 4px 0', fontSize: '20px', fontWeight: '800', color: '#FFFFFF' }}>
              {alunoSelecionado.nome}
            </h3>

            {alunoSelecionado.maquina_atual ? (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: 'rgba(16, 185, 129, 0.16)', border: '1px solid rgba(52, 211, 153, 0.35)', color: '#6EE7B7', padding: '4px 12px', borderRadius: '999px', fontSize: '12px', fontWeight: '700', marginTop: '4px' }}>
                <Wrench size={13} /> Operando: {alunoSelecionado.maquina_atual} ({alunoSelecionado.operacao_atual})
              </div>
            ) : (
              <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#94A3B8' }}>Disponível na oficina</p>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', marginTop: '20px', backgroundColor: '#05070B', padding: '14px', borderRadius: '12px', border: '1px solid #1E293B' }}>
              <div>
                <span style={{ display: 'block', fontSize: '11px', color: '#94A3B8', fontWeight: '600' }}>Nível</span>
                <strong style={{ fontSize: '18px', color: '#38BDF8', fontWeight: '900' }}>{alunoSelecionado.nivel}</strong>
              </div>
              <div style={{ borderLeft: '1px solid #1E293B', borderRight: '1px solid #1E293B' }}>
                <span style={{ display: 'block', fontSize: '11px', color: '#94A3B8', fontWeight: '600' }}>XP Total</span>
                <strong style={{ fontSize: '18px', color: '#FACC15', fontWeight: '900' }}>{alunoSelecionado.xp}</strong>
              </div>
              <div>
                <span style={{ display: 'block', fontSize: '11px', color: '#94A3B8', fontWeight: '600' }}>Operações</span>
                <strong style={{ fontSize: '18px', color: '#34D399', fontWeight: '900' }}>{Math.floor(Number(alunoSelecionado.xp || 0) / 10)}</strong>
              </div>
            </div>

            <div style={{ marginTop: '16px', textAlign: 'left' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#94A3B8', fontWeight: '700', marginBottom: '4px' }}>
                <span>Próximo nível</span>
                <span style={{ color: '#38BDF8' }}>{Number(alunoSelecionado.xp || 0) % 100} / 100 XP</span>
              </div>
              <div style={{ width: '100%', height: '8px', backgroundColor: '#1E293B', borderRadius: '999px', overflow: 'hidden' }}>
                <div style={{ width: `${Number(alunoSelecionado.xp || 0) % 100}%`, height: '100%', background: 'linear-gradient(90deg, #0284C7 0%, #38BDF8 100%)', borderRadius: '999px' }} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MENU INFERIOR DO ALUNO */}
      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(5, 7, 11, 0.88)', backdropFilter: 'blur(14px)', display: 'flex', justifyContent: 'space-around', padding: '16px 0 24px 0', borderTop: '1px solid rgba(51, 65, 85, 0.65)', zIndex: 10 }}>
        <div onClick={() => navigate('/')} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', color: '#64748B', cursor: 'pointer' }}>
          <LayoutGrid size={24} />
          <span style={{ fontSize: '10px', fontWeight: '600' }}>PROJETOS</span>
        </div>
        <div onClick={() => navigate('/retirada-estoque')} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', color: '#64748B', cursor: 'pointer' }}>
          <Package size={24} />
          <span style={{ fontSize: '10px', fontWeight: '600' }}>ESTOQUE</span>
        </div>
        <div onClick={() => navigate('/ranking')} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', color: '#FACC15', cursor: 'pointer' }}>
          <Trophy size={24} />
          <span style={{ fontSize: '10px', fontWeight: '800' }}>RANKING</span>
        </div>
      </div>
    </div>
  );
}

export default Ranking;