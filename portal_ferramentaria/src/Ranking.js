import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import * as THREE from 'three';
import {
  Trophy, LayoutGrid, Package, LogOut, Award, Crown,
  Camera, Search, X, Wrench, Zap, Volume2, VolumeX
} from 'lucide-react';

function Ranking() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const threeContainerRef = useRef(null);
  const canvas2DRef = useRef(null);

  // Referências para áudio procedural de trovões
  const audioCtxRef = useRef(null);
  const somAtivoRef = useRef(true);
  const [somAtivo, setSomAtivo] = useState(true);

  const [ranking, setRanking] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [salvandoFoto, setSalvandoFoto] = useState(false);

  // Interatividade: Busca, Filtro e Modal de Detalhes
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState('todos'); // 'todos' | 'top3' | 'ativos'
  const [alunoSelecionado, setAlunoSelecionado] = useState(null);

  const [historicoXpModal, setHistoricoXpModal] = useState([]);

  useEffect(() => {
    if (!alunoSelecionado) {
      setHistoricoXpModal([]);
      return;
    }
    axios.get(`https://gestao-ferramentaria.onrender.com/api/operadores/${alunoSelecionado.id}/xp-historico`)
      .then(res => setHistoricoXpModal(res.data))
      .catch(() => setHistoricoXpModal([]));
  }, [alunoSelecionado]);

  const calcularMedalhas = (aluno) => {
    const medalhas = [];
    if (Number(aluno.ops_no_prazo) >= 3) medalhas.push({ icone: '🎯', nome: 'Precisão CNC', cor: '#38BDF8' });
    if (Number(aluno.total_5s) >= 3) medalhas.push({ icone: '✨', nome: 'Guardião 5S', cor: '#2DD4BF' });
    if (Number(aluno.ops_sem_ocorrencia) >= 3) medalhas.push({ icone: '🛡️', nome: 'Zero Quebra', cor: '#34D399' });
    if (Number(aluno.ops_concluidas) >= 5) medalhas.push({ icone: '🔥', nome: 'Alta Produção', cor: '#FB923C' });
    if (Number(aluno.xp) >= 300) medalhas.push({ icone: '👑', nome: 'Mestre Ferramenteiro', cor: '#FACC15' });
    return medalhas;
  };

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
  // SINTETIZADOR DE TROVÕES (WEB AUDIO API - SEM ARQUIVOS EXTERNOS)
  // =========================================================================
  const tocarTrovaoProcedural = (intensidade = 1.0) => {
    if (!somAtivoRef.current) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;

      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioContextClass();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }
      if (ctx.state !== 'running') return;

      const duracao = 2.6 + Math.random() * 1.4;
      const sampleRate = ctx.sampleRate;
      const bufferSize = Math.floor(sampleRate * duracao);
      const buffer = ctx.createBuffer(1, bufferSize, sampleRate);
      const data = buffer.getChannelData(0);

      // Ruído browniano modulado com estalos iniciais e eco grave
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const t = i / sampleRate;
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.04 * white) / 1.04;

        // Estalo agudo inicial + ondas secundárias de eco nas nuvens
        const crack = t < 0.14 ? white * Math.exp(-t * 22) * 0.65 : 0;
        const eco1 = Math.sin(t * 7.5) * 0.25 + 0.75;
        const eco2 = Math.cos(t * 3.2 + 1.1) * 0.2 + 0.8;
        const envelope = Math.exp(-t * 1.15) * eco1 * eco2;

        data[i] = (lastOut * 3.8 + crack) * envelope;
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const filtroGrave = ctx.createBiquadFilter();
      filtroGrave.type = 'lowpass';
      filtroGrave.frequency.setValueAtTime(340 * intensidade, ctx.currentTime);
      filtroGrave.frequency.exponentialRampToValueAtTime(52, ctx.currentTime + duracao);

      const gainNode = ctx.createGain();
      const volumeFinal = Math.min(0.45, 0.26 * intensidade);
      gainNode.gain.setValueAtTime(0.01, ctx.currentTime);
      gainNode.gain.linearRampToValueAtTime(volumeFinal, ctx.currentTime + 0.05);
      gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duracao);

      source.connect(filtroGrave);
      filtroGrave.connect(gainNode);
      gainNode.connect(ctx.destination);

      source.start();
    } catch (e) {
      // Ignora bloqueios de autoplay antes da primeira interação
    }
  };

  const alternarSom = () => {
    const novoEstado = !somAtivo;
    setSomAtivo(novoEstado);
    somAtivoRef.current = novoEstado;

    if (novoEstado) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass && !audioCtxRef.current) {
        audioCtxRef.current = new AudioContextClass();
      }
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume();
      }
      tocarTrovaoProcedural(0.95);
    }
  };

  // Desbloqueia o AudioContext automaticamente no primeiro clique na tela
  useEffect(() => {
    const desbloquearAudio = () => {
      if (somAtivoRef.current && audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume();
      }
    };
    window.addEventListener('pointerdown', desbloquearAudio);
    return () => {
      window.removeEventListener('pointerdown', desbloquearAudio);
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  // =========================================================================
  // MOTOR HÍBRIDO 3D (THREE.JS PBR) + 2D (TEMPESTADE, RAIOS E CLARÕES)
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
    const baseFogColor = new THREE.Color(0x04070d);
    const stormFogColor = new THREE.Color(0x1e3a5f);
    scene.fog = new THREE.FogExp2(baseFogColor.getHex(), 0.052);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(4.8, 3.4, 5.6);
    camera.lookAt(0, 0.3, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.3;
    container3D.appendChild(renderer.domElement);

    // Textura procedural de aço escovado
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

    // Iluminação de Tempestade Industrial
    const hemiLight = new THREE.HemisphereLight(0x38bdf8, 0x090d16, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0x93c5fd, 1.8);
    keyLight.position.set(6, 10, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xf97316, 1.2);
    rimLight.position.set(-6, 4, -5);
    scene.add(rimLight);

    // Luz da ponta da ferramenta
    const cuttingLight = new THREE.PointLight(0xff7b00, 3.5, 9);
    cuttingLight.position.set(0, 0.35, 0);
    scene.add(cuttingLight);

    // Luzes intensas de relâmpago (impacto + iluminação de nuvens)
    const arcLight = new THREE.PointLight(0x7dd3fc, 0, 22);
    arcLight.position.set(0, 2.2, 0);
    scene.add(arcLight);

    const skyLightningLight = new THREE.DirectionalLight(0xbae6fd, 0);
    skyLightningLight.position.set(-4, 14, 3);
    scene.add(skyLightningLight);

    // Mesa T-Slot da Fresadora CNC
    const mesaMat = new THREE.MeshStandardMaterial({
      color: 0x161e29,
      metalness: 0.9,
      roughness: 0.28,
      bumpMap: brushedTexture,
      bumpScale: 0.015
    });
    const mesa = new THREE.Mesh(new THREE.BoxGeometry(14, 0.5, 10), mesaMat);
    mesa.position.y = -0.75;
    scene.add(mesa);

    const slotMat = new THREE.MeshStandardMaterial({ color: 0x06090f, metalness: 0.6, roughness: 0.7 });
    for (let z = -3.6; z <= 3.6; z += 1.8) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(14.02, 0.08, 0.22), slotMat);
      slot.position.set(0, -0.48, z);
      scene.add(slot);
    }

    // Bloco de Aço Usinado
    const acoMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.95,
      roughness: 0.2,
      bumpMap: brushedTexture,
      bumpScale: 0.02,
      roughnessMap: brushedTexture
    });
    const bloco = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.9, 3.2), acoMat);
    bloco.position.y = -0.05;
    scene.add(bloco);

    const cavidadeMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      metalness: 0.93,
      roughness: 0.15,
      bumpMap: brushedTexture,
      bumpScale: 0.01
    });
    const cavidade = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 2.0), cavidadeMat);
    cavidade.position.y = 0.39;
    scene.add(cavidade);

    // Conjunto Spindle + Cone BT40 + Fresa Helicoidal TiAlN
    const spindleGroup = new THREE.Group();
    spindleGroup.position.set(0, 0.42, 0);
    scene.add(spindleGroup);

    const holderMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.92,
      roughness: 0.24
    });

    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.46, 1.3, 32), holderMat);
    cone.position.y = 2.45;
    spindleGroup.add(cone);

    const porca = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.55, 6), holderMat);
    porca.position.y = 1.6;
    spindleGroup.add(porca);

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
    // FAÍSCAS 3D E CAVACOS METÁLICOS 3D
    // -----------------------------------------------------------------------
    const MAX_SPARKS_3D = 220;
    const sparkGeo = new THREE.BufferGeometry();
    const sparkPositions = new Float32Array(MAX_SPARKS_3D * 6);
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

    const spawnSparks3D = (ox, oy, oz, count = 16) => {
      for (let i = 0; i < count; i++) {
        const s = sparksData[sparkCursor];
        sparkCursor = (sparkCursor + 1) % MAX_SPARKS_3D;
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.07 + Math.random() * 0.19;
        s.x = ox + (Math.random() - 0.5) * 0.15;
        s.y = oy + 0.04;
        s.z = oz + (Math.random() - 0.5) * 0.15;
        s.vx = Math.cos(angle) * speed;
        s.vy = 0.06 + Math.random() * 0.17;
        s.vz = Math.sin(angle) * speed;
        s.life = 0;
        s.maxLife = 24 + Math.floor(Math.random() * 32);
      }
    };

    const CHIP_COUNT = 48;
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
      vx: (Math.random() - 0.5) * 0.035,
      vy: -(0.012 + Math.random() * 0.02),
      vz: (Math.random() - 0.5) * 0.035,
      rx: Math.random() * Math.PI,
      ry: Math.random() * Math.PI,
      rz: Math.random() * Math.PI,
      vrx: (Math.random() - 0.5) * 0.14,
      vry: (Math.random() - 0.5) * 0.14
    }));

    // -----------------------------------------------------------------------
    // RAIOS 3D MULTI-RAMIFICADOS (TRONCO PRINCIPAL + 4 RAMIFICAÇÕES)
    // -----------------------------------------------------------------------
    const BOLT_COUNT = 5;
    const BOLT_SEGMENTS = 18;
    const boltMeshes = [];
    const boltGeos = [];
    const boltMats = [];

    for (let b = 0; b < BOLT_COUNT; b++) {
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array((BOLT_SEGMENTS + 1) * 3);
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.LineBasicMaterial({
        color: b === 0 ? 0xffffff : 0x38bdf8,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending
      });
      const line = new THREE.Line(geo, mat);
      scene.add(line);
      boltGeos.push(geo);
      boltMats.push(mat);
      boltMeshes.push(line);
    }

    // -----------------------------------------------------------------------
    // 2. CAMADA 2D DE TEMPESTADE (RAIOS NO CÉU, CLARÕES E CHUVA COM VENTO)
    // -----------------------------------------------------------------------
    const ctx2D = canvas2D.getContext('2d');
    canvas2D.width = width;
    canvas2D.height = height;

    let flash2D = { alpha: 0, x: width * 0.5, y: height * 0.35, color: '125, 211, 252', skyFlash: 0 };
    const skyBolts2D = [];

    // Partículas de chuva inclinada pelo vento da tempestade
    const rainDrops = Array.from({ length: 95 }, () => ({
      x: Math.random() * (width + 200),
      y: Math.random() * height,
      len: 14 + Math.random() * 22,
      speed: 13 + Math.random() * 11,
      alpha: 0.08 + Math.random() * 0.16
    }));

    const ember2D = Array.from({ length: 30 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1 + Math.random() * 2.2,
      vx: -0.4 + (Math.random() - 0.5) * 0.6,
      vy: -(0.35 + Math.random() * 0.9),
      alpha: 0.25 + Math.random() * 0.6,
      hot: Math.random() > 0.4
    }));

    // Gera um raio 2D ramificado realista no céu escuro
    const gerarRaio2D = (startX, startY, endX, endY, intensidade = 1) => {
      const construirRamo = (x1, y1, x2, y2, passos, deslocamento) => {
        const pts = [{ x: x1, y: y1 }];
        for (let i = 1; i <= passos; i++) {
          const t = i / passos;
          const jitter = i === passos ? 0 : (Math.random() - 0.5) * deslocamento;
          pts.push({
            x: x1 + (x2 - x1) * t + jitter,
            y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * (deslocamento * 0.25)
          });
        }
        return pts;
      };

      const tronco = construirRamo(startX, startY, endX, endY, 14, 95);
      const ramos = [tronco];

      // Adiciona 3 a 4 ramificações secundárias saindo do tronco principal
      const numRamos = 3 + Math.floor(Math.random() * 2);
      for (let r = 0; r < numRamos; r++) {
        const idxOrigem = 2 + Math.floor(Math.random() * (tronco.length - 5));
        const origem = tronco[idxOrigem];
        const dirX = (Math.random() - 0.5) * 240;
        const dirY = 80 + Math.random() * 170;
        ramos.push(construirRamo(origem.x, origem.y, origem.x + dirX, origem.y + dirY, 7, 45));
      }

      skyBolts2D.push({
        ramos,
        alpha: intensidade,
        corGlow: Math.random() > 0.72 ? '#FDE047' : '#38BDF8'
      });
    };

    let cameraShake = 0;
    let reStrikeQueue = []; // Agenda estroboscópica de re-descargas do mesmo raio

    const dispararTempestade = (tx, ty, tz, comTrovao = true) => {
      const isWarm = Math.random() > 0.75;
      const corHex = isWarm ? 0xfef08a : 0x7dd3fc;
      const corRgb = isWarm ? '253, 224, 71' : '125, 211, 252';

      // 1. Constrói tronco principal 3D + 4 ramificações 3D
      const topX = tx + (Math.random() - 0.5) * 2.2;
      const topY = ty + 3.8;
      const topZ = tz + (Math.random() - 0.5) * 2.2;

      const mainPoints = [];
      for (let i = 0; i <= BOLT_SEGMENTS; i++) {
        const t = i / BOLT_SEGMENTS;
        const jitter = i === 0 || i === BOLT_SEGMENTS ? 0 : 0.36;
        mainPoints.push(new THREE.Vector3(
          topX + (tx - topX) * t + (Math.random() - 0.5) * jitter,
          topY + (ty - topY) * t + (Math.random() - 0.5) * jitter * 0.5,
          topZ + (tz - topZ) * t + (Math.random() - 0.5) * jitter
        ));
      }

      // Atualiza tronco 3D (índice 0)
      const mainPosAttr = boltGeos[0].attributes.position;
      mainPoints.forEach((p, idx) => mainPosAttr.setXYZ(idx, p.x, p.y, p.z));
      mainPosAttr.needsUpdate = true;
      boltMats[0].color.setHex(0xffffff);
      boltMats[0].opacity = 1;

      // Atualiza ramificações 3D (índices 1 a 4)
      for (let b = 1; b < BOLT_COUNT; b++) {
        const splitIdx = 3 + Math.floor(Math.random() * (BOLT_SEGMENTS - 6));
        const origin = mainPoints[splitIdx];
        const endBranch = new THREE.Vector3(
          origin.x + (Math.random() - 0.5) * 2.1,
          Math.max(0.42, origin.y - (0.8 + Math.random() * 1.4)),
          origin.z + (Math.random() - 0.5) * 2.1
        );

        const bPosAttr = boltGeos[b].attributes.position;
        for (let i = 0; i <= BOLT_SEGMENTS; i++) {
          const t = i / BOLT_SEGMENTS;
          const jit = i === 0 ? 0 : 0.22;
          bPosAttr.setXYZ(
            i,
            origin.x + (endBranch.x - origin.x) * t + (Math.random() - 0.5) * jit,
            origin.y + (endBranch.y - origin.y) * t + (Math.random() - 0.5) * jit,
            origin.z + (endBranch.z - origin.z) * t + (Math.random() - 0.5) * jit
          );
        }
        bPosAttr.needsUpdate = true;
        boltMats[b].color.setHex(corHex);
        boltMats[b].opacity = 0.95;
      }

      // 2. Iluminação intensa da cena 3D e tremor da câmera
      arcLight.color.setHex(corHex);
      arcLight.position.set(tx, ty + 0.6, tz);
      arcLight.intensity = 18;

      skyLightningLight.color.setHex(corHex);
      skyLightningLight.intensity = 6.5;

      scene.fog.color.copy(stormFogColor);
      cameraShake = Math.max(cameraShake, 0.16);

      // 3. Projeta clarão 2D + gera raio ramificado no horizonte
      const proj = new THREE.Vector3(tx, ty, tz).project(camera);
      const screenX = (proj.x * 0.5 + 0.5) * width;
      const screenY = (-(proj.y * 0.5) + 0.5) * height;

      flash2D = {
        alpha: 0.58,
        x: screenX,
        y: screenY,
        color: corRgb,
        skyFlash: 0.32
      };

      const skyX = width * (0.12 + Math.random() * 0.76);
      gerarRaio2D(skyX, 0, skyX + (Math.random() - 0.5) * 260, height * (0.35 + Math.random() * 0.35), 1.0);

      spawnSparks3D(tx, ty, tz, 36);

      if (comTrovao) {
        tocarTrovaoProcedural(0.85 + Math.random() * 0.35);
      }
    };

    // -----------------------------------------------------------------------
    // 3. LOOP DE ANIMAÇÃO SINCRONIZADO (60 FPS)
    // -----------------------------------------------------------------------
    let animId;
    let tick = 0;

    const animate = () => {
      tick++;
      const time = tick * 0.016;

      // Movimento de interpolação CNC
      const toolX = Math.sin(time * 0.85) * 1.15;
      const toolZ = Math.cos(time * 0.6) * 0.68;
      spindleGroup.position.x = toolX;
      spindleGroup.position.z = toolZ;
      spindleGroup.rotation.y += 0.34;

      // Câmera orbital + tremor de impacto de trovão
      const baseCamX = 4.6 + Math.sin(time * 0.18) * 0.9;
      const baseCamY = 3.2 + Math.cos(time * 0.22) * 0.35;
      const baseCamZ = 5.6;

      if (cameraShake > 0.001) {
        camera.position.set(
          baseCamX + (Math.random() - 0.5) * cameraShake,
          baseCamY + (Math.random() - 0.5) * cameraShake,
          baseCamZ + (Math.random() - 0.5) * cameraShake
        );
        cameraShake *= 0.89;
      } else {
        camera.position.set(baseCamX, baseCamY, baseCamZ);
      }
      camera.lookAt(0, 0.25, 0);

      // Luz da ponta de corte
      cuttingLight.position.set(toolX, 0.52, toolZ);
      cuttingLight.intensity = 3.0 + Math.sin(tick * 0.9) * 1.2 + Math.random() * 1.5;

      if (tick % 3 === 0) {
        spawnSparks3D(toolX, 0.42, toolZ, 6);
      }

      // Dispara rajadas de tempestade (com re-descargas estroboscópicas!)
      if (tick === 35 || (tick % 110 === 0 && Math.random() > 0.12)) {
        dispararTempestade(toolX, 0.42, toolZ, true);
        // Agenda 2 re-clarões rápidos (efeito relâmpago duplo/triplo)
        reStrikeQueue.push(tick + 6, tick + 14);
      }

      if (reStrikeQueue.includes(tick)) {
        reStrikeQueue = reStrikeQueue.filter(t => t !== tick);
        dispararTempestade(
          toolX + (Math.random() - 0.5) * 0.6,
          0.42,
          toolZ + (Math.random() - 0.5) * 0.6,
          false
        );
      }

      // Atenuação suave das luzes e névoa da tempestade
      for (let b = 0; b < BOLT_COUNT; b++) {
        if (boltMats[b].opacity > 0.01) {
          boltMats[b].opacity *= 0.83;
        } else {
          boltMats[b].opacity = 0;
        }
      }

      if (arcLight.intensity > 0.05) {
        arcLight.intensity *= 0.82;
        skyLightningLight.intensity *= 0.80;
        scene.fog.color.lerp(baseFogColor, 0.14);
      } else {
        arcLight.intensity = 0;
        skyLightningLight.intensity = 0;
        scene.fog.color.copy(baseFogColor);
      }

      // Atualiza faíscas 3D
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
          s.vy -= 0.0085;
          s.life++;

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

      // ---------------------------------------------------------------------
      // RENDERIZAÇÃO 2D DE TEMPESTADE (CLARÕES, RAIOS RAMIFICADOS E CHUVA)
      // ---------------------------------------------------------------------
      ctx2D.clearRect(0, 0, width, height);
      ctx2D.globalCompositeOperation = 'lighter';

      // Clarão atmosférico total no céu
      if (flash2D.skyFlash > 0.004) {
        ctx2D.fillStyle = `rgba(${flash2D.color}, ${flash2D.skyFlash})`;
        ctx2D.fillRect(0, 0, width, height);
        flash2D.skyFlash *= 0.82;
      }

      // Clarão radial + feixe óptico no ponto de descarga
      if (flash2D.alpha > 0.005) {
        const grad = ctx2D.createRadialGradient(
          flash2D.x, flash2D.y, 4,
          flash2D.x, flash2D.y, Math.max(width, height) * 0.65
        );
        grad.addColorStop(0, `rgba(${flash2D.color}, ${flash2D.alpha})`);
        grad.addColorStop(0.35, `rgba(${flash2D.color}, ${flash2D.alpha * 0.4})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx2D.fillStyle = grad;
        ctx2D.fillRect(0, 0, width, height);

        const streak = ctx2D.createLinearGradient(flash2D.x - 320, flash2D.y, flash2D.x + 320, flash2D.y);
        streak.addColorStop(0, 'rgba(0,0,0,0)');
        streak.addColorStop(0.5, `rgba(${flash2D.color}, ${flash2D.alpha * 0.9})`);
        streak.addColorStop(1, 'rgba(0,0,0,0)');
        ctx2D.fillStyle = streak;
        ctx2D.fillRect(flash2D.x - 320, flash2D.y - 2.5, 640, 5);

        flash2D.alpha *= 0.85;
      }

      // Desenha raios 2D multi-ramificados no fundo
      for (let i = skyBolts2D.length - 1; i >= 0; i--) {
        const bolt = skyBolts2D[i];
        bolt.alpha -= 0.065;
        if (bolt.alpha <= 0) {
          skyBolts2D.splice(i, 1);
          continue;
        }

        bolt.ramos.forEach((pts, rIdx) => {
          ctx2D.save();
          ctx2D.beginPath();
          ctx2D.moveTo(pts[0].x, pts[0].y);
          for (let p = 1; p < pts.length; p++) {
            ctx2D.lineTo(pts[p].x, pts[p].y);
          }
          ctx2D.strokeStyle = '#FFFFFF';
          ctx2D.shadowColor = bolt.corGlow;
          ctx2D.shadowBlur = rIdx === 0 ? 22 : 12;
          ctx2D.globalAlpha = bolt.alpha * (rIdx === 0 ? 1 : 0.72);
          ctx2D.lineWidth = rIdx === 0 ? 2.6 : 1.3;
          ctx2D.lineJoin = 'round';
          ctx2D.stroke();
          ctx2D.restore();
        });
      }

      // Chuva fina da tempestade iluminada pelos relâmpagos
      const boostChuva = flash2D.skyFlash > 0.03 ? 2.4 : 1.0;
      ctx2D.lineWidth = 1;
      for (let i = 0; i < rainDrops.length; i++) {
        const d = rainDrops[i];
        d.x -= d.speed * 0.28;
        d.y += d.speed;
        if (d.y > height) {
          d.y = -20;
          d.x = Math.random() * (width + 200);
        }
        ctx2D.beginPath();
        ctx2D.moveTo(d.x, d.y);
        ctx2D.lineTo(d.x + d.len * 0.28, d.y - d.len);
        ctx2D.strokeStyle = `rgba(148, 197, 253, ${Math.min(0.45, d.alpha * boostChuva)})`;
        ctx2D.stroke();
      }

      // Brasas e partículas de calor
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
      boltGeos.forEach(g => g.dispose());
      boltMats.forEach(m => m.dispose());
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
    <div style={{ backgroundColor: '#04070D', minHeight: '100vh', color: '#F8FAFC', fontFamily: "'Inter', sans-serif", paddingBottom: '115px', position: 'relative', overflowX: 'hidden' }}>
      
      {/* CENA 3D WEBGL (FRESADORA, BLOCO DE AÇO, FAÍSCAS E RAIOS 3D) */}
      <div
        ref={threeContainerRef}
        style={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 0
        }}
      />

      {/* CAMADA 2D ÓPTICA (TEMPESTADE, RAIOS RAMIFICADOS, CLARÕES E CHUVA) */}
      <canvas
        ref={canvas2DRef}
        style={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 1
        }}
      />

      {/* VINHETA DE CONTRASTE */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: 'radial-gradient(circle at 50% 42%, rgba(4, 7, 13, 0.14) 0%, rgba(4, 7, 13, 0.78) 100%)',
          pointerEvents: 'none',
          zIndex: 1
        }}
      />

      {/* CONTEÚDO PRINCIPAL */}
      <div style={{ position: 'relative', zIndex: 2 }}>
        
        {/* BARRA SUPERIOR */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px', maxWidth: '860px', margin: '0 auto', gap: '12px' }}>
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

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              onClick={alternarSom}
              title={somAtivo ? 'Silenciar trovões' : 'Ativar som da tempestade'}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                backgroundColor: somAtivo ? 'rgba(56, 189, 248, 0.16)' : 'rgba(15, 23, 42, 0.75)',
                backdropFilter: 'blur(8px)',
                border: somAtivo ? '1px solid rgba(56, 189, 248, 0.45)' : '1px solid rgba(100, 116, 139, 0.4)',
                color: somAtivo ? '#7DD3FC' : '#94A3B8',
                padding: '8px 12px',
                borderRadius: '10px',
                fontWeight: '700',
                fontSize: '12px',
                cursor: 'pointer'
              }}
            >
              {somAtivo ? <Volume2 size={16} /> : <VolumeX size={16} />}
              <span>{somAtivo ? 'Som' : 'Mudo'}</span>
            </button>

            <button
              onClick={handleLogout}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(8px)', border: '1px solid rgba(248, 113, 113, 0.4)', color: '#FCA5A5', padding: '8px 14px', borderRadius: '10px', fontWeight: '700', fontSize: '13px', cursor: 'pointer' }}
            >
              <LogOut size={16} /> Sair
            </button>
          </div>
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

                            {calcularMedalhas(aluno).map((m, idx) => (
                                <span
                                  key={idx}
                                  title={m.nome}
                                  style={{ fontSize: '12px', backgroundColor: 'rgba(15, 23, 42, 0.9)', border: `1px solid ${m.cor}55`, padding: '1px 5px', borderRadius: '6px' }}
                                >
                                {m.icone}
                                </span>
                              ))}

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
                <strong style={{ fontSize: '18px', color: '#34D399', fontWeight: '900' }}>{Number(alunoSelecionado.ops_concluidas) || Math.floor(Number(alunoSelecionado.xp || 0) / 10)}</strong>
                {/* CONQUISTAS DESBLOQUEADAS */}
<div style={{ marginTop: '16px', textAlign: 'left' }}>
  <span style={{ display: 'block', fontSize: '11px', color: '#94A3B8', fontWeight: '700', textTransform: 'uppercase', marginBottom: '8px' }}>
    Conquistas ({calcularMedalhas(alunoSelecionado).length})
  </span>
  {calcularMedalhas(alunoSelecionado).length === 0 ? (
    <p style={{ margin: 0, fontSize: '12px', color: '#64748B' }}>
      Conclua operações no prazo e realize 5S para desbloquear medalhas.
    </p>
  ) : (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
      {calcularMedalhas(alunoSelecionado).map((m, idx) => (
        <span
          key={idx}
          style={{ fontSize: '11px', fontWeight: '700', color: m.cor, backgroundColor: `${m.cor}1A`, border: `1px solid ${m.cor}55`, padding: '4px 8px', borderRadius: '999px' }}
        >
          {m.icone} {m.nome}
        </span>
      ))}
    </div>
  )}
</div>

{/* EXTRATO RECENTE DE XP */}
{historicoXpModal.length > 0 && (
  <div style={{ marginTop: '16px', textAlign: 'left', borderTop: '1px solid #1E293B', paddingTop: '12px' }}>
    <span style={{ display: 'block', fontSize: '11px', color: '#94A3B8', fontWeight: '700', textTransform: 'uppercase', marginBottom: '8px' }}>
      Últimos Pontos Ganhos
    </span>
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '130px', overflowY: 'auto' }}>
      {historicoXpModal.map(item => (
        <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', backgroundColor: '#05070B', padding: '6px 10px', borderRadius: '8px', border: '1px solid #1E293B' }}>
          <span style={{ color: '#CBD5E1', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginRight: '8px' }}>
            {item.motivo}
          </span>
          <strong style={{ color: '#FACC15', flexShrink: 0 }}>+{item.pontos} XP</strong>
        </div>
      ))}
    </div>
  </div>
)}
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