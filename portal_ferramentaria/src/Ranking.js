import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Trophy, LayoutGrid, Package, LogOut, Award } from 'lucide-react';

function Ranking() {
  const navigate = useNavigate();
  const [ranking, setRanking] = useState([]);
  const [carregando, setCarregando] = useState(true);

  const sessao = JSON.parse(localStorage.getItem('sessao_ferramentaria') || '{}');
  const meuId = sessao?.usuario?.id;

  useEffect(() => {
    axios.get('https://gestao-ferramentaria.onrender.com/api/ranking')
      .then(res => {
        setRanking(res.data);
        setCarregando(false);
      })
      .catch(err => {
        console.error(err);
        setCarregando(false);
      });
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('sessao_ferramentaria');
    navigate('/login');
  };

  const minhaPosicao = ranking.findIndex(item => Number(item.id) === Number(meuId)) + 1;
  const meusDados = ranking.find(item => Number(item.id) === Number(meuId));

  return (
    <div style={{ backgroundColor: '#F8F9FA', minHeight: '100vh', fontFamily: "'Inter', sans-serif", paddingBottom: '100px' }}>
      
      {/* Barra Superior */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Trophy size={26} color="#D97706" />
          <h1 style={{ fontSize: '20px', fontWeight: '800', color: '#111827', margin: 0 }}>Ranking de XP</h1>
        </div>
        <button onClick={handleLogout} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'none', border: 'none', color: '#DC2626', fontWeight: '600', fontSize: '14px', cursor: 'pointer' }}>
          <LogOut size={18} /> Sair
        </button>
      </div>

      <div style={{ padding: '0 24px', maxWidth: '700px', margin: '0 auto' }}>

        {/* Cartão de Destaque da Posição do Aluno */}
        {sessao.perfil === 'aluno' && meusDados && (
          <div style={{ backgroundColor: '#0284C7', color: '#FFFFFF', borderRadius: '16px', padding: '20px 24px', marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: '0 4px 15px rgba(2, 132, 199, 0.25)' }}>
            <div>
              <span style={{ fontSize: '12px', opacity: 0.9, fontWeight: '600', textTransform: 'uppercase' }}>Sua Posição Atual</span>
              <h2 style={{ margin: '4px 0 0 0', fontSize: '22px', fontWeight: '800' }}>
                {minhaPosicao}º Lugar — {meusDados.nome}
              </h2>
            </div>
            <div style={{ textAlign: 'right', backgroundColor: 'rgba(255,255,255,0.15)', padding: '10px 16px', borderRadius: '12px' }}>
              <span style={{ display: 'block', fontSize: '11px', fontWeight: '600' }}>SEU XP</span>
              <span style={{ fontSize: '20px', fontWeight: '800' }}>{meusDados.xp}</span>
            </div>
          </div>
        )}

        {/* Lista Geral do Ranking */}
        <div style={{ backgroundColor: '#FFFFFF', padding: '20px', borderRadius: '16px', border: '1px solid #E5E7EB' }}>
          {carregando ? (
            <p style={{ textAlign: 'center', color: '#6B7280', padding: '24px 0' }}>Carregando classificação...</p>
          ) : ranking.length === 0 ? (
            <p style={{ textAlign: 'center', color: '#6B7280', padding: '24px 0' }}>Nenhum aluno pontuou ainda.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {ranking.map((aluno, index) => {
                const posicao = index + 1;
                const souEu = Number(aluno.id) === Number(meuId);
                const corMedalha = posicao === 1 ? '#EAB308' : posicao === 2 ? '#9CA3AF' : posicao === 3 ? '#B45309' : '#6B7280';

                return (
                  <div
                    key={aluno.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '14px 16px',
                      borderRadius: '12px',
                      backgroundColor: souEu ? '#EFF6FF' : '#F9FAFB',
                      border: souEu ? '2px solid #0284C7' : '1px solid #E5E7EB'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                      <div style={{ width: '32px', textAlign: 'center', fontWeight: '800', fontSize: '16px', color: corMedalha }}>
                        {posicao <= 3 ? <Award size={22} color={corMedalha} /> : `${posicao}º`}
                      </div>
                      <div>
                        <span style={{ fontWeight: '700', color: '#111827', fontSize: '15px', display: 'block' }}>
                          {aluno.nome} {souEu && <span style={{ fontSize: '11px', color: '#0284C7', marginLeft: '6px' }}>(Você)</span>}
                        </span>
                        <span style={{ fontSize: '12px', color: '#6B7280' }}>Crachá #{aluno.id}</span>
                      </div>
                    </div>
                    <div style={{ backgroundColor: '#FEF3C7', color: '#92400E', padding: '6px 12px', borderRadius: '20px', fontWeight: '800', fontSize: '13px' }}>
                      {aluno.xp} XP
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Menu Inferior do Aluno */}
      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, backgroundColor: '#FFFFFF', display: 'flex', justifyContent: 'space-around', padding: '16px 0 24px 0', borderTop: '1px solid #F3F4F6', zIndex: 10 }}>
        <div onClick={() => navigate('/')} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', color: '#9CA3AF', cursor: 'pointer' }}><LayoutGrid size={24} /><span style={{ fontSize: '10px', fontWeight: '600' }}>PROJETOS</span></div>
        <div onClick={() => navigate('/retirada-estoque')} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', color: '#9CA3AF', cursor: 'pointer' }}><Package size={24} /><span style={{ fontSize: '10px', fontWeight: '600' }}>ESTOQUE</span></div>
        <div onClick={() => navigate('/ranking')} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', color: '#D97706', cursor: 'pointer' }}><Trophy size={24} /><span style={{ fontSize: '10px', fontWeight: '700' }}>RANKING</span></div>
      </div>
    </div>
  );
}

export default Ranking;