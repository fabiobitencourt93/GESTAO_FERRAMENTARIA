import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';

import Login from './Login';
import Projetos from './Projetos';
import PecasEstampo from './PecasEstampo';
import ProcessosPeca from './ProcessosPeca';
import RetiradaEstoque from './RetiradaEstoque';
import Ranking from './Ranking';

import Producao from './Producao';
import Ajustes from './Ajustes';
import Notificacoes from './Notificacoes';
import GerenciarAlunos from './GerenciarAlunos';
import CorrecaoApontamentos from './CorrecaoApontamentos';
import GerenciarEngenharia from './GerenciarEngenharia';
import ApontamentoRetroativo from './ApontamentoRetroativo';
import Dashboard from './Dashboard';

function RotaProtegida({ children, apenasProfessor = false }) {
  const sessao = JSON.parse(localStorage.getItem('sessao_ferramentaria') || 'null');

  if (!sessao) {
    return <Navigate to="/login" replace />;
  }

  if (apenasProfessor && sessao.perfil !== 'professor') {
    return <Navigate to="/" replace />;
  }

  return children;
}

function App() {
  return (
    <Router>
      <Routes>
        {/* Rota pública de Login */}
        <Route path="/login" element={<Login />} />

        {/* Rotas liberadas para Alunos e Professor */}
        <Route path="/" element={<RotaProtegida><Projetos /></RotaProtegida>} />
        <Route path="/estampo/:id" element={<RotaProtegida><PecasEstampo /></RotaProtegida>} />
        <Route path="/peca/:id/processos" element={<RotaProtegida><ProcessosPeca /></RotaProtegida>} />
        <Route path="/retirada-estoque" element={<RotaProtegida><RetiradaEstoque /></RotaProtegida>} />
        <Route path="/ranking" element={<RotaProtegida><Ranking /></RotaProtegida>} />

        {/* Rotas exclusivas do Professor */}
        <Route path="/producao" element={<RotaProtegida apenasProfessor><Producao /></RotaProtegida>} />
        <Route path="/ajustes" element={<RotaProtegida apenasProfessor><Ajustes /></RotaProtegida>} />
        <Route path="/notificacoes" element={<RotaProtegida apenasProfessor><Notificacoes /></RotaProtegida>} />
        <Route path="/alunos" element={<RotaProtegida apenasProfessor><GerenciarAlunos /></RotaProtegida>} />
        <Route path="/correcoes" element={<RotaProtegida apenasProfessor><CorrecaoApontamentos /></RotaProtegida>} />
        <Route path="/engenharia" element={<RotaProtegida apenasProfessor><GerenciarEngenharia /></RotaProtegida>} />
        <Route path="/retroativo" element={<RotaProtegida apenasProfessor><ApontamentoRetroativo /></RotaProtegida>} />
        <Route path="/dashboard" element={<RotaProtegida apenasProfessor><Dashboard /></RotaProtegida>} />

        {/* Qualquer rota desconhecida volta para a tela inicial */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

export default App;