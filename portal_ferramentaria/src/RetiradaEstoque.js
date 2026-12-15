import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Package, MinusCircle, X, LayoutGrid, Trophy, LogOut } from 'lucide-react';

function RetiradaEstoque() {
  const navigate = useNavigate();
  const [estoque, setEstoque] = useState([]);
  const [projetos, setProjetos] = useState([]);
  const [termoPesquisa, setTermoPesquisa] = useState('');
  const [carregando, setCarregando] = useState(true);

  // Modal de Retirada
  const [itemSelecionado, setItemSelecionado] = useState(null);
  const [quantidade, setQuantidade] = useState('');
  const [projetoId, setProjetoId] = useState('');
  const [observacao, setObservacao] = useState('');

  const sessao = JSON.parse(localStorage.getItem('sessao_ferramentaria') || '{}');

  const carregarDados = () => {
    setCarregando(true);
    Promise.all([
      axios.get('https://gestao-ferramentaria.onrender.com/api/estoque'),
      axios.get('https://gestao-ferramentaria.onrender.com/api/projetos')
    ])
      .then(([resEstoque, resProjetos]) => {
        setEstoque(resEstoque.data);
        setProjetos(resProjetos.data);
        setCarregando(false);
      })
      .catch(err => {
        console.error(err);
        setCarregando(false);
      });
  };

  useEffect(() => {
    carregarDados();
  }, []);

  const confirmarRetirada = async (e) => {
    e.preventDefault();
    if (!quantidade || Number(quantidade) <= 0) return;

    try {
      await axios.post('https://gestao-ferramentaria.onrender.com/api/estoque/movimentar', {
        item_id: itemSelecionado.id,
        tipo_movimento: 'Saída',
        quantidade,
        operador_id: sessao?.usuario?.id || null,
        projeto_id: projetoId || null,
        observacao
      });
      alert('Retirada registrada com sucesso!');
      setItemSelecionado(null);
      setQuantidade('');
      setProjetoId('');
      setObservacao('');
      carregarDados();
    } catch (error) {
      alert('Erro ao registrar retirada.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('sessao_ferramentaria');
    navigate('/login');
  };

  const estoqueFiltrado = estoque.filter(item => {
    const termo = termoPesquisa.toLowerCase();
    return (
      (item.descricao && item.descricao.toLowerCase().includes(termo)) ||
      (item.codigo_interno && item.codigo_interno.toLowerCase().includes(termo))
    );
  });

  return (
    <div style={{ backgroundColor: '#F8F9FA', minHeight: '100vh', fontFamily: "'Inter', sans-serif", paddingBottom: '100px' }}>
      
      {/* Barra Superior */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Package size={26} color="#F97316" />
          <h1 style={{ fontSize: '20px', fontWeight: '800', color: '#111827', margin: 0 }}>Retirada de Material</h1>
        </div>
        <button onClick={handleLogout} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'none', border: 'none', color: '#DC2626', fontWeight: '600', fontSize: '14px', cursor: 'pointer' }}>
          <LogOut size={18} /> Sair
        </button>
      </div>

      <div style={{ padding: '0 24px', maxWidth: '800px', margin: '0 auto' }}>
        
        {/* Barra de Pesquisa */}
        <div style={{ backgroundColor: '#FFFFFF', border: '1px solid #E5E7EB', borderRadius: '10px', padding: '12px 16px', marginBottom: '20px', display: 'flex', alignItems: 'center' }}>
          <span style={{ marginRight: '8px' }}>🔍</span>
          <input
            type="text"
            placeholder="Pesquisar material por nome ou código..."
            value={termoPesquisa}
            onChange={(e) => setTermoPesquisa(e.target.value)}
            style={{ border: 'none', outline: 'none', width: '100%', fontSize: '14px' }}
          />
        </div>

        {/* Lista de Materiais */}
        {carregando ? (
          <p style={{ textAlign: 'center', color: '#6B7280' }}>Carregando estoque...</p>
        ) : estoqueFiltrado.length === 0 ? (
          <p style={{ textAlign: 'center', color: '#6B7280' }}>Nenhum material encontrado.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {estoqueFiltrado.map(item => (
              <div key={item.id} style={{ backgroundColor: '#FFFFFF', border: '1px solid #E5E7EB', borderRadius: '12px', padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <span style={{ fontSize: '11px', fontWeight: '700', color: '#6B7280', textTransform: 'uppercase' }}>
                    {item.categoria} {item.codigo_interno ? `• ${item.codigo_interno}` : ''}
                  </span>
                  <h4 style={{ margin: '4px 0', fontSize: '16px', color: '#111827' }}>{item.descricao}</h4>
                  <span style={{ fontSize: '13px', color: '#6B7280' }}>
                    Disponível: <strong style={{ color: Number(item.quantidade_atual) <= 0 ? '#DC2626' : '#111827' }}>{item.quantidade_atual} Unid</strong>
                  </span>
                </div>

                <button
                  onClick={() => setItemSelecionado(item)}
                  style={{ backgroundColor: '#FEE2E2', color: '#991B1B', border: '1px solid #FECACA', padding: '10px 18px', borderRadius: '8px', fontWeight: '700', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <MinusCircle size={16} /> Retirar
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal de Retirada */}
      {itemSelecionado && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(17, 24, 39, 0.6)', backdropFilter: 'blur(4px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 9999 }}>
          <div style={{ backgroundColor: '#FFFFFF', padding: '24px', borderRadius: '16px', width: '90%', maxWidth: '380px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '18px', color: '#991B1B', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <MinusCircle size={20} /> Retirar Material
              </h3>
              <button onClick={() => setItemSelecionado(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF' }}><X size={22} /></button>
            </div>

            <div style={{ backgroundColor: '#F3F4F6', padding: '12px', borderRadius: '8px', marginBottom: '16px' }}>
              <strong style={{ display: 'block', fontSize: '14px', color: '#111827' }}>{itemSelecionado.descricao}</strong>
              <span style={{ fontSize: '12px', color: '#6B7280' }}>Retirando como: {sessao?.usuario?.nome} (#{sessao?.usuario?.id})</span>
            </div>

            <form onSubmit={confirmarRetirada}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#374151', marginBottom: '6px' }}>Quantidade *</label>
              <input type="number" step="0.01" min="0.01" required value={quantidade} onChange={(e) => setQuantidade(e.target.value)} placeholder="Ex: 1" style={{ width: '100%', boxSizing: 'border-box', padding: '12px', border: '1px solid #D1D5DB', borderRadius: '8px', marginBottom: '14px', fontSize: '15px' }} />

              <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#374151', marginBottom: '6px' }}>Projeto de destino (Opcional)</label>
              <select value={projetoId} onChange={(e) => setProjetoId(e.target.value)} style={{ width: '100%', boxSizing: 'border-box', padding: '12px', border: '1px solid #D1D5DB', borderRadius: '8px', marginBottom: '14px', backgroundColor: '#FFF' }}>
                <option value="">Uso geral / Sem projeto</option>
                {projetos.map(p => <option key={p.projeto_id} value={p.projeto_id}>{p.projeto}</option>)}
              </select>

              <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#374151', marginBottom: '6px' }}>Observação (Opcional)</label>
              <input type="text" value={observacao} onChange={(e) => setObservacao(e.target.value)} placeholder="Ex: Peça de reposição" style={{ width: '100%', boxSizing: 'border-box', padding: '12px', border: '1px solid #D1D5DB', borderRadius: '8px', marginBottom: '20px' }} />

              <button type="submit" style={{ width: '100%', padding: '14px', backgroundColor: '#DC2626', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontWeight: '700', fontSize: '15px', cursor: 'pointer' }}>
                Confirmar Retirada
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Menu Inferior do Aluno */}
      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, backgroundColor: '#FFFFFF', display: 'flex', justifyContent: 'space-around', padding: '16px 0 24px 0', borderTop: '1px solid #F3F4F6', zIndex: 10 }}>
        <div onClick={() => navigate('/')} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', color: '#9CA3AF', cursor: 'pointer' }}><LayoutGrid size={24} /><span style={{ fontSize: '10px', fontWeight: '600' }}>PROJETOS</span></div>
        <div onClick={() => navigate('/retirada-estoque')} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', color: '#F97316', cursor: 'pointer' }}><Package size={24} /><span style={{ fontSize: '10px', fontWeight: '700' }}>ESTOQUE</span></div>
        <div onClick={() => navigate('/ranking')} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', color: '#9CA3AF', cursor: 'pointer' }}><Trophy size={24} /><span style={{ fontSize: '10px', fontWeight: '600' }}>RANKING</span></div>
      </div>
    </div>
  );
}

export default RetiradaEstoque;