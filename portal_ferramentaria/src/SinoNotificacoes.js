import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Bell } from 'lucide-react';

function SinoNotificacoes() {
  const navigate = useNavigate();
  const [pendentes, setPendentes] = useState(0);

  const sessao = JSON.parse(localStorage.getItem('sessao_ferramentaria') || '{}');
  const isProfessor = sessao.perfil === 'professor';

  useEffect(() => {
    if (!isProfessor) return;

    const buscarContagem = () => {
      axios.get('https://gestao-ferramentaria.onrender.com/api/notificacoes/contagem')
        .then(res => setPendentes(Number(res.data?.pendentes) || 0))
        .catch(() => {});
    };

    buscarContagem();
    const intervalo = setInterval(buscarContagem, 15000);
    return () => clearInterval(intervalo);
  }, [isProfessor]);

  if (!isProfessor) return null;

  const temNotificacao = pendentes > 0;

  return (
    <>
      <style>{`
        @keyframes sinoPiscar {
          0%, 100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(220, 38, 38, 0.75); }
          50% { transform: scale(1.12); box-shadow: 0 0 0 10px rgba(220, 38, 38, 0); }
        }
        @keyframes sinoBalancar {
          0%, 100% { transform: rotate(0deg); }
          15% { transform: rotate(16deg); }
          30% { transform: rotate(-14deg); }
          45% { transform: rotate(10deg); }
          60% { transform: rotate(-8deg); }
          75% { transform: rotate(0deg); }
        }
      `}</style>

      <button
        onClick={() => navigate('/notificacoes')}
        title={temNotificacao ? `${pendentes} notificação(ões) pendente(s)` : 'Notificações'}
        style={{
          position: 'relative',
          background: temNotificacao ? '#FEE2E2' : 'none',
          border: temNotificacao ? '1px solid #EF4444' : 'none',
          borderRadius: '10px',
          cursor: 'pointer',
          padding: temNotificacao ? '6px' : '0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          animation: temNotificacao ? 'sinoPiscar 1.2s infinite' : 'none'
        }}
      >
        <Bell
          size={24}
          color={temNotificacao ? '#DC2626' : '#111827'}
          style={{ animation: temNotificacao ? 'sinoBalancar 1.2s infinite' : 'none' }}
        />

        {temNotificacao && (
          <span
            style={{
              position: 'absolute',
              top: '-6px',
              right: '-6px',
              backgroundColor: '#DC2626',
              color: '#FFFFFF',
              fontSize: '10px',
              fontWeight: '900',
              minWidth: '18px',
              height: '18px',
              borderRadius: '999px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0 4px',
              border: '2px solid #FFFFFF'
            }}
          >
            {pendentes > 9 ? '9+' : pendentes}
          </span>
        )}
      </button>
    </>
  );
}

export default SinoNotificacoes;