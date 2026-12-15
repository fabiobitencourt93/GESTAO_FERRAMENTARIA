import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ChevronLeft, Bell, Play, Square, LayoutGrid, BarChart2, Settings, X, Activity, Clock, Timer, Home, CheckCircle, Monitor, Lock, Package, Trophy, LogOut } from 'lucide-react';

function ProcessosPeca() {
  const { id } = useParams();
  const navigate = useNavigate();

  // Leitura da sessão de login
  const sessao = JSON.parse(localStorage.getItem('sessao_ferramentaria') || '{}');
  const isProfessor = sessao.perfil === 'professor';
  const isAluno = sessao.perfil === 'aluno';

  const [processos, setProcessos] = useState([]);
  
  const [modalAberto, setModalAberto] = useState(false);
  const [processoSelecionado, setProcessoSelecionado] = useState(null);
  const [operadorId, setOperadorId] = useState(
    isAluno && sessao?.usuario?.id ? String(sessao.usuario.id) : ''
  );
  const [tipoAcao, setTipoAcao] = useState(''); 
  const [ocorrencia, setOcorrencia] = useState('');
  const [agora, setAgora] = useState(new Date());
  const [carregandoAcao, setCarregandoAcao] = useState(false);

  const handleLogout = () => {
    localStorage.removeItem('sessao_ferramentaria');
    navigate('/login');
  };

  const carregarProcessos = () => {
    axios.get(`https://gestao-ferramentaria.onrender.com/api/pecas/${id}/processos`)
      .then(response => setProcessos(response.data))
      .catch(error => console.error("Erro:", error));
  };

  const formatarTempoAlvo = (minutos) => {
    if (!minutos) return 'Tempo não definido';
    
    const horas = Math.floor(minutos / 60);
    const minRestantes = minutos % 60;
    
    if (horas > 0 && minRestantes > 0) {
      return `${horas}h ${minRestantes}m`;
    } else if (horas > 0) {
      return `${horas} Horas`;
    } else {
      return `${minRestantes} Minutos`;
    }
  };

  useEffect(() => {
    carregarProcessos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    const intervalo = setInterval(() => setAgora(new Date()), 1000);
    return () => clearInterval(intervalo);
  }, []);

  const abrirModal = (proc, acao) => {
    setProcessoSelecionado(proc);
    setTipoAcao(acao);
    setOperadorId(isAluno && sessao?.usuario?.id ? String(sessao.usuario.id) : '');
    setOcorrencia('');
    setModalAberto(true);
  };

  const confirmarAcao = async (e) => {
    if (e) e.preventDefault(); 

    const crachaFinal = isAluno && sessao?.usuario?.id ? sessao.usuario.id : operadorId;
    if (!crachaFinal) return alert("Digite o ID do Aluno (Crachá)!");
    
    setCarregandoAcao(true);

    try {
      // ==========================================
      // AÇÃO 1: INICIAR OPERAÇÃO
      // ==========================================
      if (tipoAcao === 'iniciar') {
        await axios.post('https://gestao-ferramentaria.onrender.com/api/apontamentos/iniciar', {
          processo_id: processoSelecionado.id, 
          operador_id: crachaFinal
        });
        alert('▶️ Operação iniciada com sucesso!');
      } 
      // ==========================================
      // AÇÃO 2: PAUSAR / PARAR O PROCESSO
      // ==========================================
      else if (tipoAcao === 'finalizar') {
        await axios.put('https://gestao-ferramentaria.onrender.com/api/apontamentos/finalizar', {
          processo_id: processoSelecionado.id, 
          operador_id: crachaFinal,
          ocorrencia: ocorrencia
        });
        alert('⏱️ Operação pausada com sucesso!');
      }
      // ==========================================
      // AÇÃO 3: CONCLUIR 100%
      // ==========================================
      else if (tipoAcao === 'finalizar-100') {
        const certeza = window.confirm("ATENÇÃO: Você está marcando esta operação como 100% CONCLUÍDA. Confirma esta ação?");
        if (!certeza) {
          setCarregandoAcao(false);
          return; 
        }

        const resposta = await axios.put('https://gestao-ferramentaria.onrender.com/api/apontamentos/finalizar-100', {
          processo_id: processoSelecionado.id, 
          operador_id: crachaFinal,
          ocorrencia: ocorrencia
        });

        const { xp_ganho, detalhes } = resposta.data;
        const resumoBonus = (detalhes || [])
          .map(d => `• +${d.pontos} XP — ${d.motivo}`)
          .join('\n');

        alert(`✅ Operação 100% concluída!\n\n🏆 Total ganho: +${xp_ganho} XP\n${resumoBonus}`);
      }

      fecharModal();
      carregarProcessos(); 

    } catch (error) {
      console.error(error);
      alert('❌ ACESSO NEGADO: O número do crachá está incorreto ou a operação não está aberta para este crachá.');
    } finally {
      setCarregandoAcao(false);
    }
  };

  const fecharModal = () => {
    setModalAberto(false);
    setOperadorId(isAluno && sessao?.usuario?.id ? String(sessao.usuario.id) : '');
    setTipoAcao('');
    setOcorrencia('');
  };

  const formatarTempo = (dataISO) => {
    if (!dataISO) return '';
    const inicio = new Date(dataISO);
    const diferencaSegundos = Math.floor((agora.getTime() - inicio.getTime()) / 1000);
    if (diferencaSegundos < 0) return '00:00:00';
    const h = String(Math.floor(diferencaSegundos / 3600)).padStart(2, '0');
    const m = String(Math.floor((diferencaSegundos % 3600) / 60)).padStart(2, '0');
    const s = String(diferencaSegundos % 60).padStart(2, '0');
    return `${h}:${m}:${s}`;
  };

  return (
    <div style={{ backgroundColor: '#F8F9FA', minHeight: '100vh', fontFamily: "'Inter', -apple-system, sans-serif", paddingBottom: '100px' }}>
      <style>{`@keyframes pulse-fast { 0% { opacity: 1; } 50% { opacity: 0.3; } 100% { opacity: 1; } }`}</style>
      
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px 24px 12px 24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button onClick={() => navigate(-1)} style={{ background: 'none', border: 'none', padding: 0, display: 'flex', cursor: 'pointer', color: '#111827' }}><ChevronLeft size={28} /></button>
          <div>
            <h1 style={{ fontSize: '20px', fontWeight: '700', color: '#111827', margin: 0 }}>Roteiro de Fabricação</h1>
            {sessao?.usuario?.nome && (
              <span style={{ fontSize: '12px', color: '#6B7280', fontWeight: '600' }}>
                {sessao.usuario.nome} {isAluno ? `(#${sessao.usuario.id})` : '(Administrador)'}
              </span>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <button onClick={() => navigate('/')} style={{ background: 'none', border: 'none', padding: 0, display: 'flex', cursor: 'pointer', color: '#111827' }} title="Início"><Home size={24} /></button>
          {isProfessor && (
            <button onClick={() => navigate('/notificacoes')} style={{ background: 'none', border: 'none', padding: 0, display: 'flex', cursor: 'pointer', color: '#111827' }} title="Notificações"><Bell size={24} /></button>
          )}
          <button onClick={handleLogout} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'none', border: 'none', color: '#DC2626', fontWeight: '600', fontSize: '14px', cursor: 'pointer', padding: 0 }} title="Sair">
            <LogOut size={20} />
          </button>
        </div>
      </div>

      <div style={{ padding: '24px' }}>
        <div style={{ marginBottom: '24px' }}>
          <h2 style={{ fontSize: '22px', fontWeight: '700', color: '#111827', margin: '0 0 4px 0' }}>
            {processos.length > 0 && processos[0].nome_peca ? `${processos[0].nome_peca} (Pos: ${processos[0].posicao_peca})` : `Peça ID: ${id}`}
          </h2>
          <p style={{ fontSize: '14px', color: '#6B7280', margin: 0 }}>{processos.length} operações na sequência</p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {processos.map((proc) => {
            const isConcluido = proc.concluido || proc.status === 'Concluído' || proc.status === 'concluido';
            const emAndamento = !!proc.data_hora_inicio && !isConcluido;
            
            return (
              <div key={proc.id} style={{ 
                backgroundColor: isConcluido ? '#ECFDF5' : (emAndamento ? '#F0FDF4' : '#FFFFFF'), 
                border: isConcluido ? '2px solid #D1FAE5' : (emAndamento ? '2px solid #22C55E' : '2px solid transparent'),
                borderRadius: '20px', padding: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', 
                boxShadow: isConcluido ? 'none' : '0 4px 20px rgba(0,0,0,0.03)', 
                transition: 'all 0.3s ease',
                opacity: isConcluido ? 0.6 : 1
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <div style={{ backgroundColor: isConcluido ? '#D1FAE5' : (emAndamento ? '#DCFCE7' : '#FFF4ED'), color: isConcluido ? '#059669' : (emAndamento ? '#166534' : '#C2410C'), minWidth: '48px', height: '48px', borderRadius: '14px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
                    <span style={{ fontSize: '10px', fontWeight: '700' }}>OP</span>
                    <span style={{ fontSize: '16px', fontWeight: '800' }}>{proc.ordem_execucao}</span>
                  </div>
                  <div>
                    <h3 style={{ 
                      margin: 0, fontSize: '16px', fontWeight: '600', color: '#111827',
                      textDecoration: isConcluido ? 'line-through' : 'none'
                    }}>
                      {proc.nome_operacao}
                    </h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '6px' }}>
                      <p style={{ margin: 0, fontSize: '13px', color: '#6B7280', display: 'flex', alignItems: 'center', gap: '4px' }}><Activity size={14} /> {proc.maquina_sugerida}</p>
                    </div>
                    {emAndamento && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#15803D', fontWeight: '700', fontSize: '13px', marginTop: '8px' }}>
                        <Timer size={16} style={{ animation: 'pulse-fast 1.5s infinite' }} /> Rodando: {formatarTempo(proc.data_hora_inicio)}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  {!isConcluido ? (
                    <>
                      <button onClick={() => abrirModal(proc, 'iniciar')} style={{ backgroundColor: '#007A33', color: '#FFFFFF', border: 'none', borderRadius: '14px', width: '44px', height: '44px', display: 'flex', justifyContent: 'center', alignItems: 'center', cursor: 'pointer', opacity: emAndamento ? 0.5 : 1 }} disabled={emAndamento}><Play size={20} fill="currentColor" /></button>
                      <button onClick={() => abrirModal(proc, 'finalizar')} style={{ backgroundColor: '#DC2626', color: '#FFFFFF', border: 'none', borderRadius: '14px', width: '44px', height: '44px', display: 'flex', justifyContent: 'center', alignItems: 'center', cursor: 'pointer', opacity: !emAndamento ? 0.5 : 1 }} disabled={!emAndamento}><Square size={18} fill="currentColor" /></button>
                      <button onClick={() => abrirModal(proc, 'finalizar-100')} style={{ backgroundColor: '#16A34A', color: '#FFF', border: 'none', borderRadius: '14px', padding: '0 12px', fontWeight: '700', fontSize: '13px', cursor: 'pointer', boxShadow: '0 2px 4px rgba(22, 163, 74, 0.2)' }}>100%</button>
                    </>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#059669', fontWeight: '800', fontSize: '14px', backgroundColor: '#D1FAE5', padding: '8px 12px', borderRadius: '10px' }}>
                      <CheckCircle size={18} color="#059669" /> Concluído
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {modalAberto && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(17, 24, 39, 0.6)', backdropFilter: 'blur(4px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 50 }}>
          <div style={{ backgroundColor: '#FFFFFF', padding: '24px', borderRadius: '24px', width: '90%', maxWidth: '360px', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)' }}>
            
            {/* CABEÇALHO DO MODAL */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '700', color: '#111827', display: 'flex', alignItems: 'center', gap: '8px' }}>
                {tipoAcao === 'iniciar' ? <Play size={20} color="#007A33"/> : tipoAcao === 'finalizar-100' ? <CheckCircle size={20} color="#16A34A"/> : <Lock size={20} color="#DC2626" />} 
                {tipoAcao === 'iniciar' ? 'Iniciar Operação' : tipoAcao === 'finalizar-100' ? 'Concluir 100%' : 'Segurança da Máquina'}
              </h3>
              <button onClick={fecharModal} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF', padding: 0 }}><X size={24} /></button>
            </div>
            
            {/* INFORMAÇÕES DA OPERAÇÃO (CAIXA CINZA) */}
            <div style={{ backgroundColor: '#F3F4F6', padding: '16px', borderRadius: '12px', marginBottom: '20px' }}>
              <p style={{ margin: '0 0 12px 0', fontSize: '15px', color: '#111827', fontWeight: '600' }}>{processoSelecionado?.nome_operacao}</p>
              <div style={{ borderTop: '1px solid #E5E7EB', paddingTop: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <span style={{ fontSize: '13px', color: '#4B5563', fontWeight: '500', marginRight: '8px' }}>Tempo Alvo:</span>
                  <span style={{ fontSize: '14px', color: '#111827', fontWeight: '700' }}>
                    {
                      !processoSelecionado?.tempo_planejado_min || processoSelecionado.tempo_planejado_min === 0 
                        ? 'Não definido' 
                        : processoSelecionado.tempo_planejado_min >= 60 
                          ? processoSelecionado.tempo_planejado_min % 60 === 0 
                            ? `${Math.floor(processoSelecionado.tempo_planejado_min / 60)} Horas` 
                            : `${Math.floor(processoSelecionado.tempo_planejado_min / 60)}h ${processoSelecionado.tempo_planejado_min % 60}m`
                          : `${processoSelecionado.tempo_planejado_min} Minutos`
                    }
                  </span>
                </div>
              </div>
            </div>

            {/* ÁREA DE INPUTS: CRACHÁ AUTOMÁTICO PARA ALUNO OU DIGITÁVEL PARA PROFESSOR */}
            {tipoAcao === 'iniciar' ? (
              <form onSubmit={confirmarAcao}>
                {isAluno ? (
                  <div style={{ backgroundColor: '#F0FDFA', border: '1px solid #99F6E4', padding: '14px', borderRadius: '12px', marginBottom: '20px', textAlign: 'center' }}>
                    <span style={{ display: 'block', fontSize: '12px', color: '#0F766E', fontWeight: '600' }}>Operador identificado:</span>
                    <strong style={{ fontSize: '16px', color: '#115E59' }}>{sessao.usuario.nome} (#{sessao.usuario.id})</strong>
                  </div>
                ) : (
                  <div style={{ marginBottom: '20px' }}>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '8px' }}>
                      Seu ID (Crachá)
                    </label>
                    <input 
                      type="number" 
                      value={operadorId} 
                      onChange={e => setOperadorId(e.target.value)} 
                      placeholder="Ex: 20265" 
                      required 
                      style={{ width: '100%', boxSizing: 'border-box', padding: '12px', border: '1px solid #D1D5DB', borderRadius: '8px', fontSize: '16px', outline: 'none' }}
                    />
                  </div>
                )}
                
                <button type="submit" disabled={carregandoAcao} style={{ width: '100%', padding: '14px', backgroundColor: '#10B981', color: 'white', border: 'none', borderRadius: '8px', fontWeight: '700', fontSize: '15px', cursor: carregandoAcao ? 'not-allowed' : 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px' }}>
                  {carregandoAcao ? 'Aguarde...' : <><Play size={18} /> Confirmar Início</>}
                </button>
              </form>
            ) : (
              <form onSubmit={confirmarAcao}>
                {isAluno ? (
                  <div style={{ backgroundColor: '#EFF6FF', border: '1px solid #BFDBFE', padding: '14px', borderRadius: '12px', marginBottom: '20px', textAlign: 'center' }}>
                    <span style={{ display: 'block', fontSize: '12px', color: '#1D4ED8', fontWeight: '600' }}>Confirmando ação como:</span>
                    <strong style={{ fontSize: '16px', color: '#1E3A8A' }}>{sessao.usuario.nome} (#{sessao.usuario.id})</strong>
                  </div>
                ) : (
                  <div style={{ backgroundColor: '#FEF2F2', padding: '16px', borderRadius: '8px', border: '1px solid #FCA5A5', marginBottom: '20px' }}>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: '700', color: '#991B1B', marginBottom: '8px' }}>
                      Digite seu Crachá para confirmar:
                    </label>
                    <input 
                      type="number" 
                      placeholder="Seu ID..." 
                      value={operadorId} 
                      onChange={(e) => setOperadorId(e.target.value)}
                      required 
                      style={{ width: '100%', padding: '12px', borderRadius: '6px', border: '1px solid #FCA5A5', outline: 'none', fontSize: '15px', fontWeight: '600', boxSizing: 'border-box', backgroundColor: '#FFFFFF' }} 
                    />
                  </div>
                )}

                {/* CAMPO DE OCORRÊNCIA APENAS PARA FINALIZAR OU PAUSAR */}
                <div style={{ marginBottom: '24px' }}>
                  <p style={{ margin: '0 0 8px 0', fontSize: '13px', color: '#4B5563', fontWeight: '600' }}>Houve alguma ocorrência? (Opcional)</p>
                  <textarea 
                    value={ocorrencia} 
                    onChange={(e) => setOcorrencia(e.target.value)} 
                    placeholder="Ex: Quebra de pastilha, máquina travou..." 
                    style={{ width: '100%', boxSizing: 'border-box', padding: '12px', border: '1px solid #D1D5DB', borderRadius: '12px', fontSize: '14px', outline: 'none', backgroundColor: '#FAFBFC', height: '80px', resize: 'none' }} 
                  />
                </div>

                <button type="submit" disabled={carregandoAcao} style={{ width: '100%', padding: '16px', backgroundColor: tipoAcao === 'finalizar-100' ? '#16A34A' : '#DC2626', color: 'white', border: 'none', borderRadius: '14px', fontWeight: '700', fontSize: '15px', cursor: carregandoAcao ? 'not-allowed' : 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px' }}>
                  {tipoAcao === 'finalizar-100' ? <CheckCircle size={18} /> : <Square size={18} fill="currentColor" />}
                  {carregandoAcao ? 'Aguarde...' : tipoAcao === 'finalizar-100' ? 'Confirmar 100%' : 'Encerrar Tarefa / Pausar'}
                </button>
              </form>
            )}

          </div>
        </div>
      )}

      {/* MENU INFERIOR ADAPTADO POR PERFIL */}
      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, backgroundColor: '#FFFFFF', display: 'flex', justifyContent: 'space-around', padding: '16px 0 24px 0', borderTop: '1px solid #F3F4F6', zIndex: 10 }}>
        {isProfessor ? (
          <>
            <div onClick={() => navigate('/')} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', color: '#9CA3AF', cursor: 'pointer' }}>
              <LayoutGrid size={24} />
              <span style={{ fontSize: '10px', fontWeight: '600' }}>PAINEL</span>
            </div>
            <div onClick={() => navigate('/producao')} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', color: '#9CA3AF', cursor: 'pointer' }}>
              <BarChart2 size={24} />
              <span style={{ fontSize: '10px', fontWeight: '600' }}>PRODUÇÃO</span>
            </div>
            <div onClick={() => navigate('/dashboard')} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', color: '#9CA3AF', cursor: 'pointer' }}>
              <Monitor size={24} />
              <span style={{ fontSize: '10px', fontWeight: '700' }}>DASHBOARD</span>
            </div>
            <div onClick={() => navigate('/ajustes')} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', color: '#9CA3AF', cursor: 'pointer' }}>
              <Settings size={24} />
              <span style={{ fontSize: '10px', fontWeight: '600' }}>AJUSTES</span>
            </div>
          </>
        ) : (
          <>
            <div onClick={() => navigate('/')} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', color: '#111827', cursor: 'pointer' }}>
              <LayoutGrid size={24} color="#111827" />
              <span style={{ fontSize: '10px', fontWeight: '700' }}>PROJETOS</span>
            </div>
            <div onClick={() => navigate('/retirada-estoque')} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', color: '#9CA3AF', cursor: 'pointer' }}>
              <Package size={24} />
              <span style={{ fontSize: '10px', fontWeight: '600' }}>ESTOQUE</span>
            </div>
            <div onClick={() => navigate('/ranking')} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', color: '#9CA3AF', cursor: 'pointer' }}>
              <Trophy size={24} />
              <span style={{ fontSize: '10px', fontWeight: '600' }}>RANKING</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default ProcessosPeca;