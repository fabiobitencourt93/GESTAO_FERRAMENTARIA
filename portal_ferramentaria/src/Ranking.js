import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  Trophy, LayoutGrid, Package, LogOut, Award, Crown,
  Camera, Search, X, Wrench, Zap
} from 'lucide-react';

function Ranking() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const canvasRef = useRef(null);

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

  // ==========================================================
  // MOTOR DE ANIMAÇÃO CNC: FAÍSCAS, CAVACOS, RAIOS E CLARÕES
  // ==========================================================
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animationFrameId;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const faiscas = [];
    const cavacos = [];
    const raios = [];
    let claraoAlpha = 0;
    let claraoCor = '56, 189, 248'; // Azul elétrico (eletroerosão/arco)
    let claraoX = width * 0.5;
    let claraoY = height * 0.25;

    // Inicializa cavacos metálicos (espirais de aço e temperados)
    const coresCavaco = ['#94A3B8', '#CBD5E1', '#64748B', '#38BDF8', '#A78BFA', '#F59E0B'];
    for (let i = 0; i < 28; i++) {
      cavacos.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.9,
        vy: 0.6 + Math.random() * 1.4,
        angulo: Math.random() * Math.PI * 2,
        vAngulo: (Math.random() - 0.5) * 0.08,
        raio: 5 + Math.random() * 8,
        arco: Math.PI * (0.9 + Math.random() * 0.8),
        espessura: 1.5 + Math.random() * 1.5,
        cor: coresCavaco[Math.floor(Math.random() * coresCavaco.length)]
      });
    }

    // Cria jato de faíscas de usinagem
    const emitirFaiscas = (origemX, origemY, quantidade = 18) => {
      const coresFaisca = ['#FFFBEB', '#FEF08A', '#FBBF24', '#F97316', '#EA580C'];
      for (let i = 0; i < quantidade; i++) {
        const angulo = -Math.PI * Math.random(); // Espalha para cima e lados
        const velocidade = 2.5 + Math.random() * 7.5;
        faiscas.push({
          x: origemX,
          y: origemY,
          vx: Math.cos(angulo) * velocidade + (Math.random() - 0.5) * 3,
          vy: Math.sin(angulo) * velocidade - Math.random() * 2,
          vida: 0,
          vidaMax: 25 + Math.random() * 35,
          tamanho: 1.2 + Math.random() * 2,
          cor: coresFaisca[Math.floor(Math.random() * coresFaisca.length)]
        });
      }
    };

    // Gera um raio/arco elétrico ramificado + clarão
    const dispararRaio = () => {
      const startX = width * (0.15 + Math.random() * 0.7);
      const startY = 0;
      const endX = startX + (Math.random() - 0.5) * 260;
      const endY = height * (0.28 + Math.random() * 0.35);

      const segmentos = [{ x: startX, y: startY }];
      const passos = 12;
      for (let i = 1; i <= passos; i++) {
        const t = i / passos;
        const jitter = i === passos ? 0 : (Math.random() - 0.5) * 75;
        segmentos.push({
          x: startX + (endX - startX) * t + jitter,
          y: startY + (endY - startY) * t
        });
      }

      const ehArcoQuente = Math.random() > 0.65;
      claraoCor = ehArcoQuente ? '251, 191, 36' : '56, 189, 248';
      claraoX = endX;
      claraoY = endY;
      claraoAlpha = 0.24;

      raios.push({
        segmentos,
        alpha: 1,
        cor: ehArcoQuente ? '#FDE047' : '#7DD3FC'
      });

      // Gera faíscas no ponto de impacto do arco
      emitirFaiscas(endX, endY, 24);
    };

    let frameCount = 0;

    const render = () => {
      frameCount++;
      ctx.clearRect(0, 0, width, height);

      // 1. Clarão radial ambiente (quando ocorre raio ou pico de corte)
      if (claraoAlpha > 0.005) {
        const grad = ctx.createRadialGradient(claraoX, claraoY, 10, claraoX, claraoY, Math.max(width, height) * 0.65);
        grad.addColorStop(0, `rgba(${claraoCor}, ${claraoAlpha})`);
        grad.addColorStop(0.5, `rgba(${claraoCor}, ${claraoAlpha * 0.35})`);
        grad.addColorStop(1, 'rgba(6, 9, 15, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
        claraoAlpha *= 0.91;
      }

      // 2. Emissão contínua de faíscas de pontos de usinagem
      if (frameCount % 16 === 0) {
        const pontoX = Math.random() > 0.5 ? width * 0.14 : width * 0.86;
        const pontoY = height * (0.22 + Math.random() * 0.45);
        emitirFaiscas(pontoX, pontoY, 10);
        if (Math.random() > 0.75) {
          claraoCor = '249, 115, 22';
          claraoX = pontoX;
          claraoY = pontoY;
          claraoAlpha = 0.12;
        }
      }

      // 3. Disparo esporádico de raios / descargas EDM
      if (frameCount % 170 === 0 && Math.random() > 0.25) {
        dispararRaio();
      }

      // 4. Desenha Cavacos Metálicos
      for (let i = 0; i < cavacos.length; i++) {
        const c = cavacos[i];
        c.x += c.vx + Math.sin(frameCount * 0.02 + i) * 0.25;
        c.y += c.vy;
        c.angulo += c.vAngulo;

        if (c.y > height + 20) {
          c.y = -20;
          c.x = Math.random() * width;
        }
        if (c.x < -20) c.x = width + 20;
        if (c.x > width + 20) c.x = -20;

        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.angulo);
        ctx.beginPath();
        ctx.arc(0, 0, c.raio, 0, c.arco);
        ctx.strokeStyle = c.cor;
        ctx.globalAlpha = 0.42;
        ctx.lineWidth = c.espessura;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      }

      // 5. Desenha Faíscas com rastro luminoso
      for (let i = faiscas.length - 1; i >= 0; i--) {
        const f = faiscas[i];
        f.x += f.vx;
        f.y += f.vy;
        f.vy += 0.18; // Gravidade
        f.vx *= 0.985;
        f.vida++;

        const progresso = 1 - f.vida / f.vidaMax;
        if (progresso <= 0) {
          faiscas.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(f.x - f.vx * 2.2, f.y - f.vy * 2.2);
        ctx.lineTo(f.x, f.y);
        ctx.strokeStyle = f.cor;
        ctx.shadowColor = f.cor;
        ctx.shadowBlur = 8;
        ctx.globalAlpha = progresso;
        ctx.lineWidth = f.tamanho;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      }

      // 6. Desenha Raios / Arcos Elétricos
      for (let i = raios.length - 1; i >= 0; i--) {
        const r = raios[i];
        r.alpha -= 0.055;
        if (r.alpha <= 0) {
          raios.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(r.segmentos[0].x, r.segmentos[0].y);
        for (let j = 1; j < r.segmentos.length; j++) {
          ctx.lineTo(r.segmentos[j].x, r.segmentos[j].y);
        }
        ctx.strokeStyle = '#FFFFFF';
        ctx.shadowColor = r.cor;
        ctx.shadowBlur = 18;
        ctx.globalAlpha = r.alpha;
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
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
            boxShadow: `0 0 14px ${bordaCor}55`,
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
          background: 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)',
          color: '#38BDF8',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          fontWeight: '800',
          fontSize: `${Math.round(tamanho * 0.36)}px`,
          border: `3px solid ${bordaCor}`,
          boxShadow: `0 0 14px ${bordaCor}44`,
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
    <div style={{ backgroundColor: '#06090F', minHeight: '100vh', color: '#F8FAFC', fontFamily: "'Inter', sans-serif", paddingBottom: '115px', position: 'relative', overflowX: 'hidden' }}>
      
      {/* ANIMAÇÕES CSS DE FERRAMENTAS CNC E BRILHOS */}
      <style>{`
        @keyframes girarFresa {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes girarReverso {
          from { transform: rotate(360deg); }
          to { transform: rotate(0deg); }
        }
        @keyframes flutuarCoroa {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-4px); }
        }
        @keyframes pulsoNeon {
          0%, 100% { opacity: 0.85; }
          50% { opacity: 0.35; }
        }
      `}</style>

      {/* GRADE COORDENADA CNC (X / Y) DE FUNDO */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          backgroundImage: `
            linear-gradient(to right, rgba(56, 189, 248, 0.04) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(56, 189, 248, 0.04) 1px, transparent 1px)
          `,
          backgroundSize: '44px 44px',
          pointerEvents: 'none',
          zIndex: 0
        }}
      />

      {/* FERRAMENTAS CNC ROTATIVAS DE FUNDO (FRESA DE TOPO E PASTILHA INTERCAMBIÁVEL) */}
      <div style={{ position: 'fixed', top: '8%', left: '-45px', opacity: 0.08, pointerEvents: 'none', zIndex: 0, animation: 'girarFresa 26s linear infinite' }}>
        <svg width="210" height="210" viewBox="0 0 100 100" fill="none">
          <circle cx="50" cy="50" r="44" stroke="#38BDF8" strokeWidth="1.5" strokeDasharray="6 4" />
          <circle cx="50" cy="50" r="30" stroke="#94A3B8" strokeWidth="2" />
          <path d="M50 6 L56 26 L76 20 L66 38 L86 46 L68 56 L82 72 L62 70 L66 90 L50 76 L34 90 L38 70 L18 72 L32 56 L14 46 L34 38 L24 20 L44 26 Z" stroke="#38BDF8" strokeWidth="1.8" fill="rgba(56, 189, 248, 0.08)" />
          <circle cx="50" cy="50" r="10" stroke="#FACC15" strokeWidth="2" />
        </svg>
      </div>

      <div style={{ position: 'fixed', bottom: '12%', right: '-40px', opacity: 0.09, pointerEvents: 'none', zIndex: 0, animation: 'girarReverso 22s linear infinite' }}>
        <svg width="190" height="190" viewBox="0 0 100 100" fill="none">
          {/* Pastilha triangular de metal duro (CNMG / TNMG) */}
          <polygon points="50,10 88,76 12,76" stroke="#F97316" strokeWidth="2.2" fill="rgba(249, 115, 22, 0.08)" />
          <circle cx="50" cy="54" r="12" stroke="#CBD5E1" strokeWidth="2" />
          <circle cx="50" cy="54" r="42" stroke="#64748B" strokeWidth="1" strokeDasharray="3 5" />
        </svg>
      </div>

      {/* CANVAS DE PARTÍCULAS (FAÍSCAS, CAVACOS, RAIOS E CLARÕES) */}
      <canvas
        ref={canvasRef}
        style={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 1
        }}
      />

      {/* CONTEÚDO PRINCIPAL ACIMA DO PLANO DE FUNDO */}
      <div style={{ position: 'relative', zIndex: 2 }}>
        
        {/* BARRA SUPERIOR */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px', maxWidth: '860px', margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ backgroundColor: 'rgba(255,255,255,0.92)', padding: '5px 10px', borderRadius: '10px', display: 'flex', alignItems: 'center' }}>
              <img src="/logo-cecdr.png" alt="CECDR" style={{ height: '26px', objectFit: 'contain' }} />
            </div>
            <div>
              <h1 style={{ fontSize: '20px', fontWeight: '800', color: '#F8FAFC', margin: 0, letterSpacing: '-0.3px' }}>
                Ranking de Usinagem
              </h1>
              <span style={{ fontSize: '12px', color: '#38BDF8', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Zap size={12} /> Arena CNC • Classificação Ao Vivo
              </span>
            </div>
          </div>
          <button
            onClick={handleLogout}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: 'rgba(220, 38, 38, 0.14)', border: '1px solid rgba(248, 113, 113, 0.35)', color: '#FCA5A5', padding: '8px 14px', borderRadius: '10px', fontWeight: '700', fontSize: '13px', cursor: 'pointer' }}
          >
            <LogOut size={16} /> Sair
          </button>
        </div>

        <div style={{ padding: '0 24px', maxWidth: '820px', margin: '0 auto' }}>

          {/* CARTÃO DE DESTAQUE DO ALUNO LOGADO */}
          {sessao.perfil === 'aluno' && meusDados && (
            <div
              style={{
                background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.88) 0%, rgba(30, 41, 59, 0.85) 100%)',
                backdropFilter: 'blur(12px)',
                borderRadius: '20px',
                padding: '24px',
                marginBottom: '26px',
                border: '1px solid rgba(56, 189, 248, 0.4)',
                boxShadow: '0 12px 32px rgba(0, 0, 0, 0.55), inset 0 0 24px rgba(56, 189, 248, 0.08)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                
                {/* Avatar com upload de foto */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <div style={{ position: 'relative' }}>
                    {renderAvatar(meusDados, 70, '#38BDF8')}
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={salvandoFoto}
                      title="Alterar minha foto"
                      style={{ position: 'absolute', bottom: '-2px', right: '-2px', backgroundColor: '#0284C7', color: '#FFFFFF', border: '2px solid #0F172A', borderRadius: '50%', width: '28px', height: '28px', display: 'flex', justifyContent: 'center', alignItems: 'center', cursor: 'pointer', padding: 0 }}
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
                      <span style={{ backgroundColor: '#38BDF8', color: '#06090F', fontSize: '11px', fontWeight: '900', padding: '3px 10px', borderRadius: '999px' }}>
                        {minhaPosicao}º LUGAR
                      </span>
                      <span style={{ backgroundColor: 'rgba(250, 204, 21, 0.16)', border: '1px solid rgba(250, 204, 21, 0.4)', color: '#FDE047', fontSize: '11px', fontWeight: '800', padding: '2px 10px', borderRadius: '999px' }}>
                        NÍVEL {meuNivel}
                      </span>
                    </div>
                    <h2 style={{ margin: 0, fontSize: '20px', fontWeight: '800', color: '#F8FAFC' }}>{meusDados.nome}</h2>
                    <span style={{ fontSize: '12px', color: '#94A3B8' }}>
                      {salvandoFoto ? 'Salvando nova foto...' : 'Toque na câmera para atualizar sua foto'}
                    </span>
                  </div>
                </div>

                {/* Bloco de XP */}
                <div style={{ backgroundColor: 'rgba(6, 9, 15, 0.65)', padding: '12px 20px', borderRadius: '14px', textAlign: 'right', border: '1px solid rgba(250, 204, 21, 0.3)' }}>
                  <span style={{ display: 'block', fontSize: '11px', color: '#94A3B8', fontWeight: '700', textTransform: 'uppercase' }}>XP Acumulado</span>
                  <span style={{ fontSize: '26px', fontWeight: '900', color: '#FACC15', textShadow: '0 0 12px rgba(250, 204, 21, 0.4)' }}>{meuXp} XP</span>
                </div>
              </div>

              {/* Barra de Progresso para o Próximo Nível */}
              <div style={{ marginTop: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#CBD5E1', marginBottom: '6px', fontWeight: '600' }}>
                  <span>Progresso para o Nível {meuNivel + 1}</span>
                  <span style={{ color: '#38BDF8', fontWeight: '700' }}>{progressoNivel} / 100 XP</span>
                </div>
                <div style={{ width: '100%', height: '10px', backgroundColor: 'rgba(15, 23, 42, 0.9)', borderRadius: '999px', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.08)' }}>
                  <div style={{ width: `${progressoNivel}%`, height: '100%', background: 'linear-gradient(90deg, #0284C7 0%, #38BDF8 50%, #FACC15 100%)', borderRadius: '999px', transition: 'width 0.6s ease', boxShadow: '0 0 10px rgba(56, 189, 248, 0.6)' }} />
                </div>
              </div>
            </div>
          )}

          {/* PÓDIO TOP 3 (OURO, PRATA, BRONZE) */}
          {!carregando && ranking.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.15fr 1fr', gap: '12px', alignItems: 'end', marginBottom: '28px' }}>
              
              {/* 2º LUGAR - PRATA */}
              {top2 ? (
                <div
                  onClick={() => setAlunoSelecionado({ ...top2, posicaoReal: 2 })}
                  style={{ cursor: 'pointer', backgroundColor: 'rgba(15, 23, 42, 0.82)', backdropFilter: 'blur(10px)', borderRadius: '16px', padding: '16px 12px', textAlign: 'center', border: '1.5px solid #94A3B8', boxShadow: '0 6px 20px rgba(0, 0, 0, 0.45)' }}
                >
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', backgroundColor: 'rgba(148, 163, 184, 0.18)', color: '#E2E8F0', fontSize: '11px', fontWeight: '800', padding: '3px 10px', borderRadius: '999px', marginBottom: '10px' }}>
                    <Award size={14} color="#CBD5E1" /> 2º PRATA
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px' }}>
                    {renderAvatar(top2, 54, '#94A3B8')}
                  </div>
                  <div style={{ fontWeight: '800', fontSize: '13px', color: '#F8FAFC', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {top2.nome}
                  </div>
                  <div style={{ fontSize: '11px', color: '#94A3B8', fontWeight: '600', marginTop: '2px' }}>Nível {top2.nivel}</div>
                  <div style={{ marginTop: '8px', backgroundColor: 'rgba(148, 163, 184, 0.15)', color: '#F1F5F9', fontWeight: '800', fontSize: '12px', padding: '4px 8px', borderRadius: '8px' }}>
                    {top2.xp} XP
                  </div>
                </div>
              ) : <div />}

              {/* 1º LUGAR - OURO */}
              {top1 ? (
                <div
                  onClick={() => setAlunoSelecionado({ ...top1, posicaoReal: 1 })}
                  style={{ cursor: 'pointer', background: 'linear-gradient(180deg, rgba(234, 179, 8, 0.2) 0%, rgba(15, 23, 42, 0.9) 100%)', backdropFilter: 'blur(12px)', borderRadius: '18px', padding: '20px 12px', textAlign: 'center', border: '2px solid #FACC15', boxShadow: '0 10px 28px rgba(234, 179, 8, 0.25)' }}
                >
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', backgroundColor: 'rgba(250, 204, 21, 0.22)', color: '#FEF08A', fontSize: '11px', fontWeight: '900', padding: '4px 12px', borderRadius: '999px', marginBottom: '10px', animation: 'flutuarCoroa 2.8s ease-in-out infinite' }}>
                    <Crown size={15} color="#FACC15" /> 1º OURO
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '10px' }}>
                    {renderAvatar(top1, 68, '#FACC15')}
                  </div>
                  <div style={{ fontWeight: '900', fontSize: '15px', color: '#FFFFFF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {top1.nome}
                  </div>
                  <div style={{ fontSize: '12px', color: '#FDE047', fontWeight: '700', marginTop: '2px' }}>Nível {top1.nivel}</div>
                  <div style={{ marginTop: '10px', backgroundColor: 'rgba(250, 204, 21, 0.2)', border: '1px solid rgba(250, 204, 21, 0.4)', color: '#FEF08A', fontWeight: '900', fontSize: '14px', padding: '6px 10px', borderRadius: '10px' }}>
                    {top1.xp} XP
                  </div>
                </div>
              ) : <div />}

              {/* 3º LUGAR - BRONZE */}
              {top3 ? (
                <div
                  onClick={() => setAlunoSelecionado({ ...top3, posicaoReal: 3 })}
                  style={{ cursor: 'pointer', backgroundColor: 'rgba(15, 23, 42, 0.82)', backdropFilter: 'blur(10px)', borderRadius: '16px', padding: '16px 12px', textAlign: 'center', border: '1.5px solid #D97706', boxShadow: '0 6px 20px rgba(0, 0, 0, 0.45)' }}
                >
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', backgroundColor: 'rgba(217, 119, 6, 0.2)', color: '#FDBA74', fontSize: '11px', fontWeight: '800', padding: '3px 10px', borderRadius: '999px', marginBottom: '10px' }}>
                    <Award size={14} color="#F59E0B" /> 3º BRONZE
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px' }}>
                    {renderAvatar(top3, 54, '#D97706')}
                  </div>
                  <div style={{ fontWeight: '800', fontSize: '13px', color: '#F8FAFC', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {top3.nome}
                  </div>
                  <div style={{ fontSize: '11px', color: '#94A3B8', fontWeight: '600', marginTop: '2px' }}>Nível {top3.nivel}</div>
                  <div style={{ marginTop: '8px', backgroundColor: 'rgba(217, 119, 6, 0.18)', color: '#FDBA74', fontWeight: '800', fontSize: '12px', padding: '4px 8px', borderRadius: '8px' }}>
                    {top3.xp} XP
                  </div>
                </div>
              ) : <div />}

            </div>
          )}

          {/* BARRA DE BUSCA E FILTROS INTERATIVOS */}
          <div style={{ display: 'flex', gap: '10px', marginBottom: '16px', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: '200px', display: 'flex', alignItems: 'center', backgroundColor: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(8px)', border: '1px solid #1E293B', borderRadius: '10px', padding: '10px 14px' }}>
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
                    border: filtro === btn.id ? '1px solid #38BDF8' : '1px solid #1E293B',
                    backgroundColor: filtro === btn.id ? 'rgba(56, 189, 248, 0.18)' : 'rgba(15, 23, 42, 0.85)',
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
          <div style={{ backgroundColor: 'rgba(15, 23, 42, 0.78)', backdropFilter: 'blur(12px)', padding: '16px', borderRadius: '16px', border: '1px solid #1E293B', boxShadow: '0 8px 28px rgba(0, 0, 0, 0.5)' }}>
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

                  const corBorda = pos === 1 ? '#FACC15' : pos === 2 ? '#94A3B8' : pos === 3 ? '#D97706' : souEu ? '#38BDF8' : '#334155';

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
                        backgroundColor: souEu ? 'rgba(56, 189, 248, 0.12)' : 'rgba(30, 41, 59, 0.55)',
                        border: souEu ? '1.5px solid #38BDF8' : '1px solid rgba(51, 65, 85, 0.7)',
                        gap: '12px'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
                        {/* Posição / Medalha */}
                        <div style={{ width: '32px', textAlign: 'center', fontWeight: '900', fontSize: '15px', color: pos <= 3 ? corBorda : '#94A3B8', flexShrink: 0 }}>
                          {pos === 1 ? <Crown size={22} color="#FACC15" /> : pos <= 3 ? <Award size={22} color={corBorda} /> : `${pos}º`}
                        </div>

                        {/* Foto */}
                        {renderAvatar(aluno, 46, corBorda)}

                        {/* Nome, Nível e Status */}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <span style={{ fontWeight: '700', color: '#F8FAFC', fontSize: '15px' }}>
                              {aluno.nome}
                            </span>
                            {souEu && (
                              <span style={{ fontSize: '10px', backgroundColor: '#38BDF8', color: '#06090F', padding: '2px 6px', borderRadius: '6px', fontWeight: '900' }}>
                                VOCÊ
                              </span>
                            )}
                            <span style={{ fontSize: '11px', backgroundColor: 'rgba(15, 23, 42, 0.85)', color: '#CBD5E1', padding: '2px 7px', borderRadius: '6px', fontWeight: '700', border: '1px solid #334155' }}>
                              Nv. {nivel}
                            </span>
                            {aluno.maquina_atual && (
                              <span style={{ fontSize: '10px', backgroundColor: 'rgba(16, 185, 129, 0.18)', border: '1px solid rgba(52, 211, 153, 0.4)', color: '#6EE7B7', padding: '2px 7px', borderRadius: '6px', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                <Wrench size={10} style={{ animation: 'pulsoNeon 1.5s infinite' }} /> {aluno.maquina_atual}
                              </span>
                            )}
                          </div>

                          {/* Mini barra de XP */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px' }}>
                            <div style={{ flex: 1, maxWidth: '160px', height: '5px', backgroundColor: '#0F172A', borderRadius: '999px', overflow: 'hidden' }}>
                              <div style={{ width: `${barraNivel}%`, height: '100%', backgroundColor: pos === 1 ? '#FACC15' : '#38BDF8' }} />
                            </div>
                            <span style={{ fontSize: '11px', color: '#64748B', fontWeight: '600' }}>#{aluno.id}</span>
                          </div>
                        </div>
                      </div>

                      {/* XP Pill */}
                      <div style={{ backgroundColor: pos === 1 ? 'rgba(250, 204, 21, 0.2)' : 'rgba(245, 158, 11, 0.14)', border: '1px solid rgba(250, 204, 21, 0.3)', color: '#FDE047', padding: '6px 12px', borderRadius: '20px', fontWeight: '800', fontSize: '13px', flexShrink: 0 }}>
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
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(2, 6, 23, 0.8)', backdropFilter: 'blur(6px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 9999, padding: '16px', boxSizing: 'border-box' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ backgroundColor: '#0F172A', border: '1px solid #334155', borderRadius: '20px', padding: '24px', width: '100%', maxWidth: '380px', boxShadow: '0 24px 48px rgba(0,0,0,0.7)', textAlign: 'center', position: 'relative', color: '#F8FAFC' }}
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
                alunoSelecionado.posicaoReal === 1 ? '#FACC15' : alunoSelecionado.posicaoReal === 2 ? '#94A3B8' : alunoSelecionado.posicaoReal === 3 ? '#D97706' : '#38BDF8'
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

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', marginTop: '20px', backgroundColor: '#06090F', padding: '14px', borderRadius: '12px', border: '1px solid #1E293B' }}>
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

      {/* MENU INFERIOR DO ALUNO (TEMA ESCURO) */}
      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(9, 13, 22, 0.92)', backdropFilter: 'blur(12px)', display: 'flex', justifyContent: 'space-around', padding: '16px 0 24px 0', borderTop: '1px solid #1E293B', zIndex: 10 }}>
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