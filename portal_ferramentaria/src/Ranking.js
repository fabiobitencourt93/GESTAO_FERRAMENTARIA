import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  Trophy, LayoutGrid, Package, LogOut, Award, Crown,
  Camera, Search, Zap, X, Wrench, CheckCircle2
} from 'lucide-react';

function Ranking() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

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
    const intervalo = setInterval(carregarRanking, 30000); // Atualiza status ao vivo a cada 30s
    return () => clearInterval(intervalo);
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

  const renderAvatar = (aluno, tamanho = 48, bordaCor = '#E5E7EB') => {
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
            flexShrink: 0,
            backgroundColor: '#FFFFFF'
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
          backgroundColor: '#E0F2FE',
          color: '#0369A1',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          fontWeight: '800',
          fontSize: `${Math.round(tamanho * 0.36)}px`,
          border: `3px solid ${bordaCor}`,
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

  // Top 3 para o Pódio
  const top1 = ranking[0];
  const top2 = ranking[1];
  const top3 = ranking[2];

  // Lista filtrada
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
    <div style={{ backgroundColor: '#F8F9FA', minHeight: '100vh', fontFamily: "'Inter', sans-serif", paddingBottom: '110px' }}>
      
      {/* BARRA SUPERIOR */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <img src="/logo-cecdr.png" alt="CECDR" style={{ height: '32px', objectFit: 'contain' }} />
          <div>
            <h1 style={{ fontSize: '20px', fontWeight: '800', color: '#111827', margin: 0 }}>Ranking de Desempenho</h1>
            <span style={{ fontSize: '12px', color: '#6B7280', fontWeight: '600' }}>Classificação oficial da turma</span>
          </div>
        </div>
        <button onClick={handleLogout} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'none', border: 'none', color: '#DC2626', fontWeight: '600', fontSize: '14px', cursor: 'pointer' }}>
          <LogOut size={18} /> Sair
        </button>
      </div>

      <div style={{ padding: '0 24px', maxWidth: '820px', margin: '0 auto' }}>

        {/* CARTÃO DE DESTAQUE DO ALUNO LOGADO */}
        {sessao.perfil === 'aluno' && meusDados && (
          <div style={{ background: 'linear-gradient(135deg, #0F172A 0%, #1E293B 100%)', color: '#FFFFFF', borderRadius: '20px', padding: '24px', marginBottom: '24px', boxShadow: '0 10px 25px rgba(15, 23, 42, 0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
              
              {/* Avatar com upload de foto */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <div style={{ position: 'relative' }}>
                  {renderAvatar(meusDados, 68, '#38BDF8')}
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
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <span style={{ backgroundColor: '#38BDF8', color: '#0F172A', fontSize: '11px', fontWeight: '800', padding: '2px 8px', borderRadius: '999px' }}>
                      {minhaPosicao}º LUGAR
                    </span>
                    <span style={{ backgroundColor: 'rgba(255,255,255,0.12)', color: '#FDE047', fontSize: '11px', fontWeight: '800', padding: '2px 8px', borderRadius: '999px' }}>
                      NÍVEL {meuNivel}
                    </span>
                  </div>
                  <h2 style={{ margin: 0, fontSize: '20px', fontWeight: '800' }}>{meusDados.nome}</h2>
                  <span style={{ fontSize: '12px', color: '#94A3B8' }}>
                    {salvandoFoto ? 'Salvando nova foto...' : 'Toque na câmera para atualizar sua foto'}
                  </span>
                </div>
              </div>

              {/* Bloco de XP */}
              <div style={{ backgroundColor: 'rgba(255,255,255,0.08)', padding: '12px 20px', borderRadius: '14px', textAlign: 'right', border: '1px solid rgba(255,255,255,0.1)' }}>
                <span style={{ display: 'block', fontSize: '11px', color: '#94A3B8', fontWeight: '700', textTransform: 'uppercase' }}>XP Acumulado</span>
                <span style={{ fontSize: '26px', fontWeight: '900', color: '#FACC15' }}>{meuXp} XP</span>
              </div>
            </div>

            {/* Barra de Progresso para o Próximo Nível */}
            <div style={{ marginTop: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#CBD5E1', marginBottom: '6px', fontWeight: '600' }}>
                <span>Progresso para o Nível {meuNivel + 1}</span>
                <span>{progressoNivel} / 100 XP</span>
              </div>
              <div style={{ width: '100%', height: '10px', backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: '999px', overflow: 'hidden' }}>
                <div style={{ width: `${progressoNivel}%`, height: '100%', background: 'linear-gradient(90deg, #38BDF8 0%, #FACC15 100%)', borderRadius: '999px', transition: 'width 0.6s ease' }} />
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
                style={{ cursor: 'pointer', backgroundColor: '#FFFFFF', borderRadius: '16px', padding: '16px 12px', textAlign: 'center', border: '2px solid #CBD5E1', boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}
              >
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', backgroundColor: '#F1F5F9', color: '#475569', fontSize: '11px', fontWeight: '800', padding: '3px 10px', borderRadius: '999px', marginBottom: '10px' }}>
                  <Award size={14} color="#64748B" /> 2º PRATA
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px' }}>
                  {renderAvatar(top2, 54, '#94A3B8')}
                </div>
                <div style={{ fontWeight: '800', fontSize: '13px', color: '#111827', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {top2.nome}
                </div>
                <div style={{ fontSize: '11px', color: '#6B7280', fontWeight: '600', marginTop: '2px' }}>Nível {top2.nivel}</div>
                <div style={{ marginTop: '8px', backgroundColor: '#F1F5F9', color: '#334155', fontWeight: '800', fontSize: '12px', padding: '4px 8px', borderRadius: '8px' }}>
                  {top2.xp} XP
                </div>
              </div>
            ) : <div />}

            {/* 1º LUGAR - OURO */}
            {top1 ? (
              <div
                onClick={() => setAlunoSelecionado({ ...top1, posicaoReal: 1 })}
                style={{ cursor: 'pointer', background: 'linear-gradient(180deg, #FEFCE8 0%, #FFFFFF 100%)', borderRadius: '18px', padding: '20px 12px', textAlign: 'center', border: '2px solid #FACC15', boxShadow: '0 8px 20px rgba(234, 179, 8, 0.18)' }}
              >
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', backgroundColor: '#FEF08A', color: '#854D0E', fontSize: '11px', fontWeight: '900', padding: '4px 12px', borderRadius: '999px', marginBottom: '10px' }}>
                  <Crown size={15} color="#CA8A04" /> 1º OURO
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '10px' }}>
                  {renderAvatar(top1, 68, '#EAB308')}
                </div>
                <div style={{ fontWeight: '900', fontSize: '15px', color: '#111827', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {top1.nome}
                </div>
                <div style={{ fontSize: '12px', color: '#A16207', fontWeight: '700', marginTop: '2px' }}>Nível {top1.nivel}</div>
                <div style={{ marginTop: '10px', backgroundColor: '#FEF08A', color: '#854D0E', fontWeight: '900', fontSize: '14px', padding: '6px 10px', borderRadius: '10px' }}>
                  {top1.xp} XP
                </div>
              </div>
            ) : <div />}

            {/* 3º LUGAR - BRONZE */}
            {top3 ? (
              <div
                onClick={() => setAlunoSelecionado({ ...top3, posicaoReal: 3 })}
                style={{ cursor: 'pointer', backgroundColor: '#FFFFFF', borderRadius: '16px', padding: '16px 12px', textAlign: 'center', border: '2px solid #FDBA74', boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}
              >
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', backgroundColor: '#FFEDD5', color: '#9A3412', fontSize: '11px', fontWeight: '800', padding: '3px 10px', borderRadius: '999px', marginBottom: '10px' }}>
                  <Award size={14} color="#C2410C" /> 3º BRONZE
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px' }}>
                  {renderAvatar(top3, 54, '#D97706')}
                </div>
                <div style={{ fontWeight: '800', fontSize: '13px', color: '#111827', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {top3.nome}
                </div>
                <div style={{ fontSize: '11px', color: '#6B7280', fontWeight: '600', marginTop: '2px' }}>Nível {top3.nivel}</div>
                <div style={{ marginTop: '8px', backgroundColor: '#FFEDD5', color: '#9A3412', fontWeight: '800', fontSize: '12px', padding: '4px 8px', borderRadius: '8px' }}>
                  {top3.xp} XP
                </div>
              </div>
            ) : <div />}

          </div>
        )}

        {/* BARRA DE BUSCA E FILTROS INTERATIVOS */}
        <div style={{ display: 'flex', gap: '10px', marginBottom: '16px', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '200px', display: 'flex', alignItems: 'center', backgroundColor: '#FFFFFF', border: '1px solid #E5E7EB', borderRadius: '10px', padding: '10px 14px' }}>
            <Search size={16} color="#9CA3AF" style={{ marginRight: '8px' }} />
            <input
              type="text"
              placeholder="Buscar colega por nome ou crachá..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              style={{ border: 'none', outline: 'none', width: '100%', fontSize: '13px', color: '#111827' }}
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
                  border: filtro === btn.id ? 'none' : '1px solid #E5E7EB',
                  backgroundColor: filtro === btn.id ? '#111827' : '#FFFFFF',
                  color: filtro === btn.id ? '#FFFFFF' : '#4B5563',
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
        <div style={{ backgroundColor: '#FFFFFF', padding: '16px', borderRadius: '16px', border: '1px solid #E5E7EB', boxShadow: '0 2px 10px rgba(0,0,0,0.02)' }}>
          {carregando ? (
            <p style={{ textAlign: 'center', color: '#6B7280', padding: '24px 0' }}>Carregando classificação...</p>
          ) : rankingFiltrado.length === 0 ? (
            <p style={{ textAlign: 'center', color: '#6B7280', padding: '24px 0' }}>Nenhum aluno encontrado para este filtro.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {rankingFiltrado.map((aluno) => {
                const pos = aluno.posicaoReal;
                const souEu = Number(aluno.id) === Number(meuId);
                const xp = Number(aluno.xp || 0);
                const nivel = Number(aluno.nivel || 1);
                const barraNivel = xp % 100;

                const corBorda = pos === 1 ? '#EAB308' : pos === 2 ? '#94A3B8' : pos === 3 ? '#D97706' : souEu ? '#0284C7' : '#E5E7EB';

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
                      backgroundColor: souEu ? '#EFF6FF' : '#F9FAFB',
                      border: souEu ? '2px solid #0284C7' : '1px solid #E5E7EB',
                      gap: '12px',
                      transition: 'transform 0.15s'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
                      {/* Posição / Medalha */}
                      <div style={{ width: '32px', textAlign: 'center', fontWeight: '900', fontSize: '15px', color: pos <= 3 ? corBorda : '#6B7280', flexShrink: 0 }}>
                        {pos === 1 ? <Crown size={22} color="#EAB308" /> : pos <= 3 ? <Award size={22} color={corBorda} /> : `${pos}º`}
                      </div>

                      {/* Foto */}
                      {renderAvatar(aluno, 46, corBorda)}

                      {/* Nome, Nível e Status */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: '700', color: '#111827', fontSize: '15px' }}>
                            {aluno.nome}
                          </span>
                          {souEu && (
                            <span style={{ fontSize: '10px', backgroundColor: '#0284C7', color: '#FFFFFF', padding: '2px 6px', borderRadius: '6px', fontWeight: '800' }}>
                              VOCÊ
                            </span>
                          )}
                          <span style={{ fontSize: '11px', backgroundColor: '#E5E7EB', color: '#374151', padding: '2px 7px', borderRadius: '6px', fontWeight: '700' }}>
                            Nv. {nivel}
                          </span>
                          {aluno.maquina_atual && (
                            <span style={{ fontSize: '10px', backgroundColor: '#DCFCE7', color: '#166534', padding: '2px 7px', borderRadius: '6px', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                              <Wrench size={10} /> {aluno.maquina_atual}
                            </span>
                          )}
                        </div>

                        {/* Mini barra de XP */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px' }}>
                          <div style={{ flex: 1, maxWidth: '160px', height: '5px', backgroundColor: '#E5E7EB', borderRadius: '999px', overflow: 'hidden' }}>
                            <div style={{ width: `${barraNivel}%`, height: '100%', backgroundColor: pos === 1 ? '#EAB308' : '#0284C7' }} />
                          </div>
                          <span style={{ fontSize: '11px', color: '#6B7280', fontWeight: '600' }}>#{aluno.id}</span>
                        </div>
                      </div>
                    </div>

                    {/* XP Pill */}
                    <div style={{ backgroundColor: pos === 1 ? '#FEF08A' : '#FEF3C7', color: '#92400E', padding: '6px 12px', borderRadius: '20px', fontWeight: '800', fontSize: '13px', flexShrink: 0 }}>
                      {xp} XP
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* MODAL INTERATIVO DE PERFIL DO ALUNO */}
      {alunoSelecionado && (
        <div
          onClick={() => setAlunoSelecionado(null)}
          style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(17, 24, 39, 0.65)', backdropFilter: 'blur(4px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 9999, padding: '16px', boxSizing: 'border-box' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ backgroundColor: '#FFFFFF', borderRadius: '20px', padding: '24px', width: '100%', maxWidth: '380px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.15)', textAlign: 'center', position: 'relative' }}
          >
            <button
              onClick={() => setAlunoSelecionado(null)}
              style={{ position: 'absolute', top: '16px', right: '16px', background: 'none', border: 'none', color: '#9CA3AF', cursor: 'pointer' }}
            >
              <X size={22} />
            </button>

            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '12px' }}>
              {renderAvatar(
                alunoSelecionado,
                84,
                alunoSelecionado.posicaoReal === 1 ? '#EAB308' : alunoSelecionado.posicaoReal === 2 ? '#94A3B8' : alunoSelecionado.posicaoReal === 3 ? '#D97706' : '#0284C7'
              )}
            </div>

            <span style={{ backgroundColor: '#F3F4F6', color: '#374151', fontSize: '11px', fontWeight: '800', padding: '4px 10px', borderRadius: '999px' }}>
              {alunoSelecionado.posicaoReal}º LUGAR • CRACHÁ #{alunoSelecionado.id}
            </span>

            <h3 style={{ margin: '10px 0 4px 0', fontSize: '20px', fontWeight: '800', color: '#111827' }}>
              {alunoSelecionado.nome}
            </h3>

            {alunoSelecionado.maquina_atual ? (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: '#DCFCE7', color: '#166534', padding: '4px 12px', borderRadius: '999px', fontSize: '12px', fontWeight: '700', marginTop: '4px' }}>
                <Wrench size={13} /> Operando: {alunoSelecionado.maquina_atual} ({alunoSelecionado.operacao_atual})
              </div>
            ) : (
              <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#6B7280' }}>Disponível na oficina</p>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', marginTop: '20px', backgroundColor: '#F8FAFC', padding: '14px', borderRadius: '12px', border: '1px solid #E5E7EB' }}>
              <div>
                <span style={{ display: 'block', fontSize: '11px', color: '#6B7280', fontWeight: '600' }}>Nível</span>
                <strong style={{ fontSize: '18px', color: '#0284C7', fontWeight: '900' }}>{alunoSelecionado.nivel}</strong>
              </div>
              <div style={{ borderLeft: '1px solid #E5E7EB', borderRight: '1px solid #E5E7EB' }}>
                <span style={{ display: 'block', fontSize: '11px', color: '#6B7280', fontWeight: '600' }}>XP Total</span>
                <strong style={{ fontSize: '18px', color: '#D97706', fontWeight: '900' }}>{alunoSelecionado.xp}</strong>
              </div>
              <div>
                <span style={{ display: 'block', fontSize: '11px', color: '#6B7280', fontWeight: '600' }}>Operações</span>
                <strong style={{ fontSize: '18px', color: '#16A34A', fontWeight: '900' }}>{Math.floor(Number(alunoSelecionado.xp || 0) / 10)}</strong>
              </div>
            </div>

            <div style={{ marginTop: '16px', textAlign: 'left' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#6B7280', fontWeight: '700', marginBottom: '4px' }}>
                <span>Próximo nível</span>
                <span>{Number(alunoSelecionado.xp || 0) % 100} / 100 XP</span>
              </div>
              <div style={{ width: '100%', height: '8px', backgroundColor: '#E5E7EB', borderRadius: '999px', overflow: 'hidden' }}>
                <div style={{ width: `${Number(alunoSelecionado.xp || 0) % 100}%`, height: '100%', backgroundColor: '#0284C7', borderRadius: '999px' }} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MENU INFERIOR DO ALUNO */}
      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, backgroundColor: '#FFFFFF', display: 'flex', justifyContent: 'space-around', padding: '16px 0 24px 0', borderTop: '1px solid #F3F4F6', zIndex: 10 }}>
        <div onClick={() => navigate('/')} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', color: '#9CA3AF', cursor: 'pointer' }}><LayoutGrid size={24} /><span style={{ fontSize: '10px', fontWeight: '600' }}>PROJETOS</span></div>
        <div onClick={() => navigate('/retirada-estoque')} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', color: '#9CA3AF', cursor: 'pointer' }}><Package size={24} /><span style={{ fontSize: '10px', fontWeight: '600' }}>ESTOQUE</span></div>
        <div onClick={() => navigate('/ranking')} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', color: '#D97706', cursor: 'pointer' }}><Trophy size={24} /><span style={{ fontSize: '10px', fontWeight: '700' }}>RANKING</span></div>
      </div>
    </div>
  );
}

export default Ranking;