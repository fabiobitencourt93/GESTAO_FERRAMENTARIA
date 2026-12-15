import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Key, User, ShieldCheck } from 'lucide-react';

function Login() {
  const navigate = useNavigate();
  const [aba, setAba] = useState('aluno'); // 'aluno' ou 'professor'
  const [cracha, setCracha] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setErro('');
    setCarregando(true);

    try {
      const payload = aba === 'aluno'
        ? { tipo: 'aluno', cracha, senha }
        : { tipo: 'professor', senha };

      const res = await axios.post('https://gestao-ferramentaria.onrender.com/api/auth/login', payload);

      const dadosSessao = aba === 'professor'
        ? { ...res.data, adminKey: res.data.adminKey || senha }
        : res.data;

      localStorage.setItem('sessao_ferramentaria', JSON.stringify(dadosSessao));
      navigate('/');
    } catch (err) {
      setErro(err.response?.data?.error || 'Erro ao conectar com o servidor.');
    } finally {
      setCarregando(false);
    }
  };

  return (
    <div style={{ backgroundColor: '#F8F9FA', minHeight: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '24px', fontFamily: "'Inter', sans-serif" }}>
      <div style={{ backgroundColor: '#FFFFFF', padding: '32px', borderRadius: '16px', boxShadow: '0 4px 20px rgba(0,0,0,0.06)', width: '100%', maxWidth: '380px' }}>
        
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <img src="/logo-cecdr.png" alt="CECDR" style={{ height: '40px', objectFit: 'contain', marginBottom: '12px' }} />
          <h2 style={{ margin: 0, fontSize: '20px', color: '#111827', fontWeight: '800' }}>Gestão de Ferramentaria</h2>
          <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#6B7280' }}>Faça login para continuar</p>
        </div>

        {/* SELETOR DE PERFIL */}
        <div style={{ display: 'flex', backgroundColor: '#F3F4F6', padding: '4px', borderRadius: '10px', marginBottom: '24px' }}>
          <button
            type="button"
            onClick={() => { setAba('aluno'); setErro(''); setSenha(''); }}
            style={{ flex: 1, padding: '10px', border: 'none', borderRadius: '8px', fontWeight: '700', fontSize: '13px', cursor: 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '6px', backgroundColor: aba === 'aluno' ? '#FFFFFF' : 'transparent', color: aba === 'aluno' ? '#0284C7' : '#6B7280', boxShadow: aba === 'aluno' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none' }}
          >
            <User size={16} /> Aluno
          </button>
          <button
            type="button"
            onClick={() => { setAba('professor'); setErro(''); setSenha(''); }}
            style={{ flex: 1, padding: '10px', border: 'none', borderRadius: '8px', fontWeight: '700', fontSize: '13px', cursor: 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '6px', backgroundColor: aba === 'professor' ? '#FFFFFF' : 'transparent', color: aba === 'professor' ? '#111827' : '#6B7280', boxShadow: aba === 'professor' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none' }}
          >
            <ShieldCheck size={16} /> Professor
          </button>
        </div>

        <form onSubmit={handleLogin}>
          {aba === 'aluno' && (
            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#374151', marginBottom: '6px' }}>Número do Crachá (ID)</label>
              <input
                type="number"
                required
                value={cracha}
                onChange={(e) => setCracha(e.target.value)}
                placeholder="Ex: 20265"
                style={{ width: '100%', boxSizing: 'border-box', padding: '14px', border: '1px solid #D1D5DB', borderRadius: '10px', fontSize: '15px', outline: 'none' }}
              />
            </div>
          )}

          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#374151', marginBottom: '6px' }}>
              {aba === 'aluno' ? 'Sua Senha Pessoal' : 'Senha de Administrador'}
            </label>
            <input
              type="password"
              required
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              placeholder="Digite sua senha..."
              style={{ width: '100%', boxSizing: 'border-box', padding: '14px', border: '1px solid #D1D5DB', borderRadius: '10px', fontSize: '15px', outline: 'none' }}
            />
          </div>

          {erro && (
            <div style={{ backgroundColor: '#FEF2F2', color: '#DC2626', padding: '10px 12px', borderRadius: '8px', fontSize: '13px', fontWeight: '600', marginBottom: '16px', textAlign: 'center' }}>
              {erro}
            </div>
          )}

          <button
            type="submit"
            disabled={carregando}
            style={{ width: '100%', padding: '14px', backgroundColor: aba === 'aluno' ? '#0284C7' : '#111827', color: '#FFFFFF', border: 'none', borderRadius: '10px', fontWeight: '700', fontSize: '15px', cursor: carregando ? 'wait' : 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px' }}
          >
            <Key size={18} /> {carregando ? 'Entrando...' : 'Entrar no Sistema'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default Login;