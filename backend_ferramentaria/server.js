require('dotenv').config();

const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const cron = require('node-cron');

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

if (!process.env.DATABASE_URL) {
    console.error('AVISO: Variável de ambiente DATABASE_URL não definida.');
}

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

// ==========================================
// FUNÇÕES AUXILIARES
// ==========================================
const getTurmaAtiva = async () => {
    const res = await pool.query('SELECT id FROM turmas WHERE ativa = true LIMIT 1');
    return res.rows.length > 0 ? res.rows[0].id : 1;
};

const calcularXpDinamico = (nomeOperacao, tempoPlanejado, teveApontamentoReal, tempoRealMin, ocorrencia, prefixo = 'Conclusão') => {
    const detalhesXp = [];
    const xpBase = tempoPlanejado > 0
        ? Math.min(40, 10 + Math.floor(tempoPlanejado / 30) * 5)
        : 10;

    detalhesXp.push({
        categoria: 'operacao',
        pontos: xpBase,
        motivo: `${prefixo}: ${nomeOperacao}`
    });

    if (teveApontamentoReal) {
        detalhesXp.push({
            categoria: 'disciplina',
            pontos: 5,
            motivo: 'Disciplina de apontamento (Play/Stop)'
        });

        if (tempoPlanejado > 0 && tempoRealMin <= tempoPlanejado && tempoRealMin >= tempoPlanejado * 0.2) {
            detalhesXp.push({
                categoria: 'eficiencia',
                pontos: 15,
                motivo: `Meta batida (${Math.round(tempoRealMin)}m / ${tempoPlanejado}m)`
            });
        }

        if (!ocorrencia || ocorrencia.trim() === '') {
            detalhesXp.push({
                categoria: 'qualidade',
                pontos: 5,
                motivo: 'Operação limpa (zero ocorrências)'
            });
        }
    }

    const xpTotalGanho = detalhesXp.reduce((acc, item) => acc + item.pontos, 0);
    return { xpTotalGanho, detalhesXp };
};

// ==========================================
// ROTAS DE TURMAS / SEMESTRES
// ==========================================
app.get('/api/turmas', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM turmas ORDER BY id DESC');
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/turmas', async (req, res) => {
    try {
        const { nome } = req.body;
        await pool.query('UPDATE turmas SET ativa = false');
        const result = await pool.query('INSERT INTO turmas (nome, ativa) VALUES ($1, true) RETURNING *', [nome]);
        res.status(201).json(result.rows[0]);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/turmas/:id/ativar', async (req, res) => {
    try {
        const { id } = req.params;
        await pool.query('UPDATE turmas SET ativa = false');
        await pool.query('UPDATE turmas SET ativa = true WHERE id = $1', [id]);
        res.json({ message: "Turma ativada com sucesso!" });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ==========================================
// ROTA 1: Lista Geral de Projetos (COM CÁLCULO BLINDADO DE PROGRESSO)
// ==========================================
app.get('/api/projetos', async (req, res) => {
    try {
        const turma_id = req.query.turma_id || await getTurmaAtiva();
        const query = `
            SELECT 
                p.id AS projeto_id, p.nome AS projeto, p.status, p.imagem,
                TO_CHAR(p.data_inicio, 'DD/MM/YYYY') AS data_inicio,
                TO_CHAR(p.data_fim, 'DD/MM/YYYY') AS data_fim,
                TO_CHAR(p.data_conclusao, 'DD/MM/YYYY') AS data_conclusao,
                e.nome AS estampo, e.id AS estampo_id, e.tipo AS tipo,
                
                -- CONTA TODAS AS OPERAÇÕES (Total)
                (SELECT COUNT(pr.id) 
                 FROM processos pr 
                 JOIN pecas pe ON pr.peca_id = pe.id 
                 JOIN estampos es ON pe.estampo_id = es.id 
                 WHERE es.projeto_id = p.id) AS total_processos,
                 
                -- CONTA APENAS AS CONCLUÍDAS
                (SELECT COUNT(pr.id) 
                 FROM processos pr 
                 JOIN pecas pe ON pr.peca_id = pe.id 
                 JOIN estampos es ON pe.estampo_id = es.id 
                 WHERE es.projeto_id = p.id AND (pr.status = 'Concluído' OR pr.status = 'concluido')) AS processos_concluidos

            FROM projetos p
            LEFT JOIN estampos e ON p.id = e.projeto_id
            WHERE p.turma_id = $1
            ORDER BY p.id DESC;
        `;
        const result = await pool.query(query, [turma_id]);
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ==========================================
// ROTA: Cadastrar novo Projeto e Estampo (COM TURMA)
// ==========================================
app.post('/api/projetos', async (req, res) => {
    try {
        const { nome, data_inicio, data_fim, tipo, turma_id, imagem } = req.body;
        const idTurmaFinal = turma_id || await getTurmaAtiva();

        if (!nome || !data_inicio || !tipo) return res.status(400).json({ error: 'Dados obrigatórios faltando.' });

        const resultProjeto = await pool.query(
            'INSERT INTO projetos (nome, data_inicio, data_fim, turma_id, imagem) VALUES ($1, $2, $3, $4, $5) RETURNING *',
            [nome, data_inicio, data_fim || null, idTurmaFinal, imagem || null]
        );

        const projetoCriado = resultProjeto.rows[0];

        const resultEstampo = await pool.query(
            'INSERT INTO estampos (nome, projeto_id, tipo) VALUES ($1, $2, $3) RETURNING *',
            [projetoCriado.nome, projetoCriado.id, tipo]
        );

        res.json({ projeto: projetoCriado, estampo: resultEstampo.rows[0] });
    } catch (err) { res.status(500).json({ erroBanco: err.message }); }
});

app.put('/api/projetos/:id/concluir', async (req, res) => {
    try {
        await pool.query("UPDATE projetos SET status = 'Concluído', data_conclusao = CURRENT_DATE WHERE id = $1", [req.params.id]);
        res.json({ message: "Projeto concluído com sucesso" });
    } catch (err) { res.status(500).json({ erroBanco: err.message }); }
});

app.put('/api/projetos/:id/reabrir', async (req, res) => {
    try {
        await pool.query("UPDATE projetos SET status = 'Em Execução', data_conclusao = NULL WHERE id = $1", [req.params.id]);
        res.json({ message: "Projeto reaberto" });
    } catch (err) { res.status(500).json({ erroBanco: err.message }); }
});

app.delete('/api/projetos/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM estampos WHERE projeto_id = $1', [req.params.id]);
        await pool.query('DELETE FROM projetos WHERE id = $1', [req.params.id]);
        res.json({ message: "Projeto excluído" });
    } catch (err) { res.status(500).json({ erroBanco: err.message }); }
});

app.get('/api/estampos/:id/pecas', async (req, res) => {
    try {
        const query = `
            SELECT 
                pe.*,
                (SELECT COUNT(*) FROM processos pr WHERE pr.peca_id = pe.id) AS total_processos,
                (SELECT COUNT(*) FROM processos pr WHERE pr.peca_id = pe.id AND pr.status = 'Concluído') AS processos_concluidos
            FROM pecas pe
            WHERE pe.estampo_id = $1
            ORDER BY pe.pos ASC
        `;
        const result = await pool.query(query, [req.params.id]);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/pecas/:id/processos', async (req, res) => {
    try {
        const query = `
            SELECT pr.*, pe.pos AS posicao_peca, pe.nome AS nome_peca,
            (SELECT MIN(data_hora_inicio) FROM apontamentos WHERE processo_id = pr.id AND data_hora_fim IS NULL) as data_hora_inicio
            FROM processos pr JOIN pecas pe ON pr.peca_id = pe.id
            WHERE pr.peca_id = $1 ORDER BY pr.ordem_execucao ASC
        `;
        const result = await pool.query(query, [req.params.id]);
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/apontamentos/iniciar', async (req, res) => {
    try {
        const result = await pool.query(
            'INSERT INTO apontamentos (processo_id, operador_id, data_hora_inicio) VALUES ($1, $2, CURRENT_TIMESTAMP) RETURNING *',
            [req.body.processo_id, req.body.operador_id]
        );
        res.json({ message: 'Operação iniciada', apontamento: result.rows[0] });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ==========================================
// PAUSAR / FINALIZAR OPERAÇÃO (COM XP DE 5S)
// ==========================================
app.put('/api/apontamentos/finalizar', async (req, res) => {
    const { processo_id, operador_id, ocorrencia } = req.body;
    try {
        const result = await pool.query(`
            UPDATE apontamentos 
            SET data_hora_fim = CURRENT_TIMESTAMP, ocorrencia = $3 
            WHERE processo_id = $1 AND operador_id = $2 AND data_hora_fim IS NULL 
            RETURNING *, EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - data_hora_inicio)) / 60.0 AS duracao_min
        `, [processo_id, operador_id, ocorrencia || null]);

        if (result.rowCount === 0) {
            return res.status(403).json({ error: 'Operação não encontrada.' });
        }

        const apontamento = result.rows[0];
        let xp5sGanho = 0;

        // Verifica se é apontamento de 5S / Limpeza
        const textoOcorrencia = (ocorrencia || '').toLowerCase();
        const is5S = textoOcorrencia.includes('5s') || textoOcorrencia.includes('limpeza');

        if (is5S && Number(apontamento.duracao_min) >= 3) {
            // Garante no máximo 1 recompensa de 5S por dia por aluno
            const jaGanhouHoje = await pool.query(`
                SELECT id FROM xp_historico 
                WHERE operador_id = $1 
                  AND categoria = '5s' 
                  AND DATE(criado_em AT TIME ZONE 'America/Sao_Paulo') = DATE(CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo')
            `, [operador_id]);

            if (jaGanhouHoje.rows.length === 0) {
                xp5sGanho = 10;
                await pool.query(
                    `INSERT INTO xp_historico (operador_id, processo_id, pontos, categoria, motivo) VALUES ($1, $2, $3, '5s', 'Organização e Limpeza (5S)')`,
                    [operador_id, processo_id, xp5sGanho]
                );
                await pool.query(
                    `UPDATE operadores SET xp_acumulado = COALESCE(xp_acumulado, 0) + $1 WHERE id = $2`,
                    [xp5sGanho, operador_id]
                );
            }
        }

        res.json({
            message: xp5sGanho > 0
                ? `Limpeza 5S finalizada! Você ganhou +${xp5sGanho} XP!`
                : 'Operação pausada/finalizada!',
            xp_ganho: xp5sGanho,
            apontamento
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// CONCLUIR / SOLICITAR 100% (SEMPRE EXIGE APROVAÇÃO PARA ALUNOS)
// ==========================================
app.put('/api/apontamentos/finalizar-100', async (req, res) => {
    const { processo_id, operador_id, ocorrencia } = req.body;
    const adminKey = req.headers['x-admin-password'];
    const isProfessorReq = Boolean(process.env.ADMIN_PASSWORD && adminKey === process.env.ADMIN_PASSWORD);

    try {
        // 1. Consulta dados completos do processo
        const procQuery = await pool.query(
            'SELECT peca_id, ordem_execucao, nome_operacao, tempo_planejado_min, status FROM processos WHERE id = $1',
            [processo_id]
        );
        if (procQuery.rows.length === 0) {
            return res.status(404).json({ error: 'Operação não encontrada.' });
        }

        const processo = procQuery.rows[0];
        if (processo.status === 'Concluído' || processo.status === 'concluido') {
            return res.status(400).json({ error: 'Esta operação já foi concluída anteriormente.' });
        }

        // 2. TRAVA DE SEQUÊNCIA (Para alunos): bloqueia 100% se houver operação anterior em aberto
        if (!isProfessorReq) {
            const anterioresPendentes = await pool.query(`
                SELECT ordem_execucao, nome_operacao
                FROM processos
                WHERE peca_id = $1
                  AND ordem_execucao < $2
                  AND COALESCE(status, '') NOT IN ('Concluído', 'concluido')
                ORDER BY ordem_execucao ASC
                LIMIT 1
            `, [processo.peca_id, processo.ordem_execucao]);

            if (anterioresPendentes.rows.length > 0) {
                const ant = anterioresPendentes.rows[0];
                return res.status(400).json({
                    error: `A operação anterior (OP ${ant.ordem_execucao} - ${ant.nome_operacao}) ainda não foi concluída e aprovada.`
                });
            }
        }

        const tempoPlanejado = Number(processo.tempo_planejado_min) || 0;

        // 3. Fecha eventual apontamento em aberto (trava o cronômetro no instante do clique)
        const fechouAberto = await pool.query(`
            UPDATE apontamentos
            SET data_hora_fim = CURRENT_TIMESTAMP, ocorrencia = COALESCE($3, ocorrencia)
            WHERE processo_id = $1 AND operador_id = $2 AND data_hora_fim IS NULL
            RETURNING id
        `, [processo_id, operador_id, ocorrencia || null]);

        const historicoReal = await pool.query(`
            SELECT
                COUNT(*) AS total_sessoes,
                COALESCE(SUM(EXTRACT(EPOCH FROM (data_hora_fim - data_hora_inicio)) / 60.0), 0) AS total_min
            FROM apontamentos
            WHERE processo_id = $1 AND operador_id = $2 AND data_hora_fim IS NOT NULL
        `, [processo_id, operador_id]);

        const teveApontamentoReal = fechouAberto.rowCount > 0 || Number(historicoReal.rows[0].total_sessoes) > 0;
        let tempoRealMin = Number(historicoReal.rows[0].total_min) || 0;

        // 4. REGRA DO ALUNO: TODA conclusão 100% vira solicitação para o Professor aprovar
        if (!isProfessorReq) {
            const jaPendente = await pool.query(
                `SELECT id FROM notificacoes WHERE processo_id = $1 AND status = 'pendente'`,
                [processo_id]
            );

            if (jaPendente.rows.length > 0) {
                return res.status(200).json({
                    aguardando_aprovacao: true,
                    message: 'Já existe uma solicitação aguardando aprovação do professor para esta operação.'
                });
            }

            const opQuery = await pool.query('SELECT nome FROM operadores WHERE id = $1', [operador_id]);
            const nomeAluno = opQuery.rows[0]?.nome || `Crachá #${operador_id}`;

            await pool.query(
                `UPDATE processos SET status = 'Aguardando Aprovação' WHERE id = $1`,
                [processo_id]
            );

            const mensagemNotif = teveApontamentoReal
                ? `${nomeAluno} solicitou aprovação 100% em "${processo.nome_operacao}" (Tempo apontado: ${Math.round(tempoRealMin)}m / Meta: ${tempoPlanejado}m).`
                : `${nomeAluno} solicitou aprovação 100% SEM APONTAMENTO em "${processo.nome_operacao}".`;

            await pool.query(
                `INSERT INTO notificacoes (tipo, processo_id, operador_id, ocorrencia, mensagem, status)
                 VALUES ('aprovacao_100', $1, $2, $3, $4, 'pendente')`,
                [processo_id, operador_id, ocorrencia || null, mensagemNotif]
            );

            return res.status(202).json({
                aguardando_aprovacao: true,
                message: 'Solicitação de 100% enviada! Aguarde a inspeção e aprovação do professor.'
            });
        }

        // 5. FLUXO DO PROFESSOR: conclui diretamente
        if (!teveApontamentoReal) {
            const tempoFallback = tempoPlanejado > 0 ? tempoPlanejado : 1;
            await pool.query(`
                INSERT INTO apontamentos (processo_id, operador_id, data_hora_inicio, data_hora_fim, ocorrencia)
                VALUES ($1, $2, CURRENT_TIMESTAMP - (CAST($3 AS NUMERIC) * INTERVAL '1 minute'), CURRENT_TIMESTAMP, $4)
            `, [processo_id, operador_id, tempoFallback, ocorrencia || null]);
            tempoRealMin = tempoFallback;
        }

        await pool.query(`UPDATE processos SET status = 'Concluído' WHERE id = $1`, [processo_id]);
        await pool.query(
            `UPDATE notificacoes SET status = 'aprovada', resolvido_em = CURRENT_TIMESTAMP WHERE processo_id = $1 AND status = 'pendente'`,
            [processo_id]
        );

        const { xpTotalGanho, detalhesXp } = calcularXpDinamico(
            processo.nome_operacao, tempoPlanejado, teveApontamentoReal, tempoRealMin, ocorrencia, 'Conclusão'
        );

        for (const item of detalhesXp) {
            await pool.query(
                `INSERT INTO xp_historico (operador_id, processo_id, pontos, categoria, motivo) VALUES ($1, $2, $3, $4, $5)`,
                [operador_id, processo_id, item.pontos, item.categoria, item.motivo]
            );
        }

        await pool.query(
            `UPDATE operadores SET xp_acumulado = COALESCE(xp_acumulado, 0) + $1 WHERE id = $2`,
            [xpTotalGanho, operador_id]
        );

        res.json({
            aguardando_aprovacao: false,
            message: `Operação concluída! +${xpTotalGanho} XP creditados!`,
            xp_ganho: xpTotalGanho,
            detalhes: detalhesXp
        });
    } catch (error) {
        console.error("Erro no 100%:", error);
        res.status(500).json({ error: error.message });
    }
});

// ==========================================
// ROTAS DE NOTIFICAÇÕES DO PROFESSOR
// ==========================================
app.get('/api/notificacoes/contagem', async (req, res) => {
    try {
        const result = await pool.query(`SELECT COUNT(*)::int AS pendentes FROM notificacoes WHERE status = 'pendente'`);
        res.json({ pendentes: result.rows[0].pendentes });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/notificacoes', async (req, res) => {
    const adminKey = req.headers['x-admin-password'];
    if (!process.env.ADMIN_PASSWORD || adminKey !== process.env.ADMIN_PASSWORD) {
        return res.status(401).json({ error: 'Acesso não autorizado.' });
    }

    try {
        const result = await pool.query(`
            SELECT 
                n.id,
                n.tipo,
                n.processo_id,
                n.operador_id,
                n.ocorrencia,
                n.mensagem,
                n.status,
                TO_CHAR(n.criado_em AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') AS data_solicitacao,
                TO_CHAR(n.resolvido_em AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') AS data_resolucao,
                o.nome AS aluno_nome,
                pr.nome_operacao,
                pr.maquina_sugerida,
                pr.tempo_planejado_min,
                pe.nome AS peca_nome,
                pe.pos AS peca_pos,
                proj.nome AS projeto_nome
            FROM notificacoes n
            LEFT JOIN operadores o ON n.operador_id = o.id
            LEFT JOIN processos pr ON n.processo_id = pr.id
            LEFT JOIN pecas pe ON pr.peca_id = pe.id
            LEFT JOIN estampos est ON pe.estampo_id = est.id
            LEFT JOIN projetos proj ON est.projeto_id = proj.id
            ORDER BY (n.status = 'pendente') DESC, n.criado_em DESC
            LIMIT 50
        `);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/notificacoes/:id/aprovar', async (req, res) => {
    const adminKey = req.headers['x-admin-password'];
    if (!process.env.ADMIN_PASSWORD || adminKey !== process.env.ADMIN_PASSWORD) {
        return res.status(401).json({ error: 'Acesso não autorizado.' });
    }

    const { id } = req.params;
    try {
        await pool.query('BEGIN');

        const notifRes = await pool.query(
            `SELECT * FROM notificacoes WHERE id = $1 AND status = 'pendente'`,
            [id]
        );
        if (notifRes.rows.length === 0) {
            await pool.query('ROLLBACK');
            return res.status(404).json({ error: 'Notificação não encontrada ou já resolvida.' });
        }

        const notif = notifRes.rows[0];
        const procRes = await pool.query(
            `SELECT nome_operacao, tempo_planejado_min FROM processos WHERE id = $1`,
            [notif.processo_id]
        );
        const processo = procRes.rows[0];
        const tempoPlanejado = Number(processo?.tempo_planejado_min) || 0;

        // Verifica se o aluno já possui apontamentos reais registrados nesta operação
        const historicoReal = await pool.query(`
            SELECT
                COUNT(*) AS total_sessoes,
                COALESCE(SUM(EXTRACT(EPOCH FROM (data_hora_fim - data_hora_inicio)) / 60.0), 0) AS total_min
            FROM apontamentos
            WHERE processo_id = $1 AND operador_id = $2 AND data_hora_fim IS NOT NULL
        `, [notif.processo_id, notif.operador_id]);

        const teveApontamentoReal = Number(historicoReal.rows[0].total_sessoes) > 0;
        let tempoRealMin = Number(historicoReal.rows[0].total_min) || 0;

        // Se solicitou sem dar Play, gera o apontamento retroativo (sem bônus de disciplina/eficiência)
        if (!teveApontamentoReal) {
            const tempoFallback = tempoPlanejado > 0 ? tempoPlanejado : 1;
            await pool.query(`
                INSERT INTO apontamentos (processo_id, operador_id, data_hora_inicio, data_hora_fim, ocorrencia)
                VALUES ($1, $2, CURRENT_TIMESTAMP - (CAST($3 AS NUMERIC) * INTERVAL '1 minute'), CURRENT_TIMESTAMP, $4)
            `, [notif.processo_id, notif.operador_id, tempoFallback, notif.ocorrencia || 'Conclusão 100% aprovada pelo professor (sem apontamento prévio)']);
            tempoRealMin = tempoFallback;
        }

        // Conclui o processo
        await pool.query(`UPDATE processos SET status = 'Concluído' WHERE id = $1`, [notif.processo_id]);

        // Calcula o XP Dinâmico respeitando se houve apontamento real ou não
        const { xpTotalGanho, detalhesXp } = calcularXpDinamico(
            processo?.nome_operacao || 'Operação',
            tempoPlanejado,
            teveApontamentoReal,
            tempoRealMin,
            notif.ocorrencia,
            'Aprovado'
        );

        for (const item of detalhesXp) {
            await pool.query(
                `INSERT INTO xp_historico (operador_id, processo_id, pontos, categoria, motivo) VALUES ($1, $2, $3, $4, $5)`,
                [notif.operador_id, notif.processo_id, item.pontos, item.categoria, item.motivo]
            );
        }

        await pool.query(
            `UPDATE operadores SET xp_acumulado = COALESCE(xp_acumulado, 0) + $1 WHERE id = $2`,
            [xpTotalGanho, notif.operador_id]
        );

        await pool.query(
            `UPDATE notificacoes SET status = 'aprovada', resolvido_em = CURRENT_TIMESTAMP WHERE id = $1`,
            [id]
        );

        await pool.query('COMMIT');
        res.json({
            message: `Operação aprovada e concluída! +${xpTotalGanho} XP creditados ao aluno.`,
            xp_ganho: xpTotalGanho,
            detalhes: detalhesXp
        });
    } catch (err) {
        await pool.query('ROLLBACK');
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/notificacoes/:id/rejeitar', async (req, res) => {
    const adminKey = req.headers['x-admin-password'];
    if (!process.env.ADMIN_PASSWORD || adminKey !== process.env.ADMIN_PASSWORD) {
        return res.status(401).json({ error: 'Acesso não autorizado.' });
    }

    const { id } = req.params;
    try {
        await pool.query('BEGIN');

        const notifRes = await pool.query(
            `SELECT * FROM notificacoes WHERE id = $1 AND status = 'pendente'`,
            [id]
        );
        if (notifRes.rows.length === 0) {
            await pool.query('ROLLBACK');
            return res.status(404).json({ error: 'Notificação não encontrada ou já resolvida.' });
        }

        const notif = notifRes.rows[0];

        await pool.query(`UPDATE processos SET status = 'Pendente' WHERE id = $1`, [notif.processo_id]);
        await pool.query(
            `UPDATE notificacoes SET status = 'rejeitada', resolvido_em = CURRENT_TIMESTAMP WHERE id = $1`,
            [id]
        );

        await pool.query('COMMIT');
        res.json({ message: 'Solicitação recusada. A operação voltou a ficar aberta.' });
    } catch (err) {
        await pool.query('ROLLBACK');
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/apontamentos/manual', async (req, res) => {
    try {
        await pool.query(
            `INSERT INTO apontamentos (processo_id, operador_id, data_hora_inicio, data_hora_fim) VALUES ($1, $2, $3, $4)`,
            [req.body.processo_id, req.body.operador_id, req.body.data_hora_inicio, req.body.data_hora_fim]
        );
        res.json({ message: 'Apontamento retroativo salvo!' });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.put('/api/apontamentos/:id/ocorrencia', async (req, res) => {
    try {
        await pool.query("UPDATE apontamentos SET ocorrencia = $1 WHERE id = $2", [req.body.ocorrencia, req.params.id]);
        res.json({ message: "Ocorrência registrada com sucesso!" });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ==========================================
// RELATÓRIOS (FILTRADOS POR TURMA DOS PROJETOS)
// ==========================================
app.get('/api/relatorios/desempenho', async (req, res) => {
    try {
        const turma_id = req.query.turma_id || await getTurmaAtiva();
        const query = `
            WITH tempo_real AS (
                SELECT processo_id, SUM(EXTRACT(EPOCH FROM (data_hora_fim - data_hora_inicio)) / 60.0) AS total_realizado_min
                FROM apontamentos WHERE data_hora_fim IS NOT NULL GROUP BY processo_id
            )
            SELECT p.nome AS projeto, pe.nome AS peca, SUM(pr.tempo_planejado_min) AS total_planejado, SUM(COALESCE(tr.total_realizado_min, 0)) AS total_realizado
            FROM processos pr JOIN pecas pe ON pr.peca_id = pe.id JOIN estampos e ON pe.estampo_id = e.id JOIN projetos p ON e.projeto_id = p.id LEFT JOIN tempo_real tr ON pr.id = tr.processo_id
            WHERE p.turma_id = $1 GROUP BY p.nome, pe.nome ORDER BY p.nome, pe.nome;
        `;
        const result = await pool.query(query, [turma_id]);
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/relatorios/processos', async (req, res) => {
    try {
        const turma_id = req.query.turma_id || await getTurmaAtiva();
        const operador_id = req.query.operador_id;

        let query = `
            WITH apontamentos_unicos AS (
                SELECT 
                    processo_id,
                    operador_id,
                    EXTRACT(EPOCH FROM (data_hora_fim - data_hora_inicio))/60.0 AS duracao,
                    ROW_NUMBER() OVER(
                        PARTITION BY operador_id, processo_id, CAST(data_hora_inicio AS DATE) 
                        ORDER BY id DESC
                    ) as rn
                FROM apontamentos
                WHERE data_hora_fim IS NOT NULL 
                  AND data_hora_fim >= data_hora_inicio
            ),
            tempo_real_processo AS (
                SELECT 
                    a.processo_id, 
                    SUM(a.duracao) AS total_realizado,
                    MAX(op.nome) AS operador_nome,
                    MAX(op.id) AS operador_id_reg
                FROM apontamentos_unicos a
                LEFT JOIN operadores op ON a.operador_id = op.id
                WHERE a.rn = 1
                GROUP BY a.processo_id
            )
            SELECT 
                proj.nome AS projeto, 
                pec.nome AS peca, 
                pr.nome_operacao AS processo, 
                pr.maquina_sugerida AS maquina, 
                MAX(pr.tempo_planejado_min) AS planejado, 
                COALESCE(MAX(tr.total_realizado), 0) AS realizado,
                COALESCE(MAX(tr.operador_nome), 'Não informado') AS operador_nome,
                MAX(tr.operador_id_reg) AS operador_id_reg
            FROM processos pr 
            JOIN pecas pec ON pr.peca_id = pec.id 
            JOIN estampos est ON pec.estampo_id = est.id 
            JOIN projetos proj ON est.projeto_id = proj.id 
            LEFT JOIN tempo_real_processo tr ON tr.processo_id = pr.id
            WHERE proj.turma_id = $1
        `;

        const params = [turma_id];

        if (operador_id && operador_id !== 'todos') {
            query += ` AND tr.operador_id_reg = $2`;
            params.push(operador_id);
        }

        query += ` 
            GROUP BY proj.nome, pec.nome, pr.nome_operacao, pr.maquina_sugerida
            ORDER BY proj.nome, pec.nome, MIN(pr.ordem_execucao);
        `;

        const result = await pool.query(query, params);
        res.json(result.rows);
    } catch (err) {
        console.error("Erro na rota de relatórios/processos:", err);
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/ocorrencias', async (req, res) => {
    try {
        const turma_id = req.query.turma_id || await getTurmaAtiva();
        const query = `
            SELECT a.id, a.ocorrencia, TO_CHAR(a.data_hora_fim, 'DD/MM/YYYY HH24:MI') AS data_registro, o.nome AS operador, pr.nome_operacao AS operacao, pec.nome AS peca, proj.nome AS projeto
            FROM apontamentos a LEFT JOIN operadores o ON a.operador_id = o.id JOIN processos pr ON a.processo_id = pr.id JOIN pecas pec ON pr.peca_id = pec.id JOIN estampos est ON pec.estampo_id = est.id JOIN projetos proj ON est.projeto_id = proj.id
            WHERE a.ocorrencia IS NOT NULL AND TRIM(a.ocorrencia) <> '' AND proj.turma_id = $1 ORDER BY a.data_hora_fim DESC;
        `;
        const result = await pool.query(query, [turma_id]);
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ==========================================
// ROTA 8: Status Ao Vivo dos Alunos (ORDENADO POR XP)
// ==========================================
app.get('/api/relatorios/ao-vivo', async (req, res) => {
    try {
        const turma_id = req.query.turma_id || await getTurmaAtiva();
        const query = `
            SELECT 
                o.id AS operador_id, 
                o.nome AS operador_nome, 
                COALESCE(o.xp_acumulado, 0) AS xp_acumulado,
                FLOOR(COALESCE(o.xp_acumulado, 0) / 100) + 1 AS nivel,
                pr.nome_operacao, 
                pr.maquina_sugerida, 
                pe.nome AS nome_peca, 
                a.data_hora_inicio,
                a.processo_id, 
                (SELECT EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - MAX(data_hora_fim))) / 60 
                 FROM apontamentos 
                 WHERE operador_id = o.id AND data_hora_fim IS NOT NULL) AS ocioso_minutos
            FROM operadores o 
            LEFT JOIN apontamentos a ON o.id = a.operador_id AND a.data_hora_fim IS NULL 
            LEFT JOIN processos pr ON a.processo_id = pr.id 
            LEFT JOIN pecas pe ON pr.peca_id = pe.id
            WHERE o.turma_id = $1 
            ORDER BY COALESCE(o.xp_acumulado, 0) DESC, o.nome ASC;
        `;
        const result = await pool.query(query, [turma_id]);
        res.json(result.rows);
    } catch (err) {
        console.error("Erro na Rota Ao Vivo:", err.message);
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// ALUNOS (ROTA PÚBLICA SEM SENHA + ROTA ADMIN PROTEGIDA)
// ==========================================
app.get('/api/operadores', async (req, res) => {
    try {
        const turma_id = req.query.turma_id || await getTurmaAtiva();
        const result = await pool.query(
            'SELECT id, nome, COALESCE(xp_acumulado, 0) AS xp_acumulado, turma_id FROM operadores WHERE turma_id = $1 ORDER BY nome ASC',
            [turma_id]
        );
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/operadores/admin', async (req, res) => {
    const adminKey = req.headers['x-admin-password'];
    if (!process.env.ADMIN_PASSWORD || adminKey !== process.env.ADMIN_PASSWORD) {
        return res.status(401).json({ error: 'Acesso não autorizado.' });
    }
    try {
        const turma_id = req.query.turma_id || await getTurmaAtiva();
        const result = await pool.query(
            'SELECT id, nome, senha, COALESCE(xp_acumulado, 0) AS xp_acumulado, turma_id FROM operadores WHERE turma_id = $1 ORDER BY nome ASC',
            [turma_id]
        );
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/operadores', async (req, res) => {
    const { id, nome, senha, turma_id } = req.body;
    const senhaFinal = senha && senha.trim() !== '' ? senha.trim() : '1234';
    try {
        const idTurmaFinal = turma_id || await getTurmaAtiva();
        const result = await pool.query(
            'INSERT INTO operadores (id, nome, senha, turma_id) VALUES ($1, $2, $3, $4) RETURNING id, nome, turma_id',
            [id, nome, senhaFinal, idTurmaFinal]
        );
        res.json(result.rows[0]);
    } catch (err) {
        if (err.code === '23505') return res.status(400).json({ error: 'Este crachá já está cadastrado.' });
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/operadores/:id', async (req, res) => {
    const { id } = req.params;
    const { nome, senha } = req.body;

    try {
        if (nome && senha) {
            await pool.query('UPDATE operadores SET nome = $1, senha = $2 WHERE id = $3', [nome.trim(), senha.trim(), id]);
        } else if (nome) {
            await pool.query('UPDATE operadores SET nome = $1 WHERE id = $2', [nome.trim(), id]);
        } else if (senha) {
            await pool.query('UPDATE operadores SET senha = $1 WHERE id = $2', [senha.trim(), id]);
        } else {
            return res.status(400).json({ error: 'Nenhum dado enviado para atualização.' });
        }
        res.json({ message: 'Dados do aluno atualizados!' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/operadores/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM operadores WHERE id = $1', [req.params.id]);
        res.json({ message: 'Aluno removido' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ==========================================
// EXTRATO RECENTE DE XP DO ALUNO (PARA O MODAL)
// ==========================================
app.get('/api/operadores/:id/xp-historico', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT id, pontos, categoria, motivo, TO_CHAR(criado_em AT TIME ZONE 'America/Sao_Paulo', 'DD/MM HH24:MI') AS data
            FROM xp_historico
            WHERE operador_id = $1
            ORDER BY criado_em DESC
            LIMIT 8
        `, [req.params.id]);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// CONCEDER OU DESCONTAR XP MANUAL (APENAS PROFESSOR)
// ==========================================
app.post('/api/operadores/:id/xp-manual', async (req, res) => {
    const adminKey = req.headers['x-admin-password'];
    if (!process.env.ADMIN_PASSWORD || adminKey !== process.env.ADMIN_PASSWORD) {
        return res.status(401).json({ error: 'Acesso não autorizado.' });
    }

    const { id } = req.params;
    const { pontos, motivo } = req.body;
    const valorPontos = parseInt(pontos, 10);

    if (!valorPontos || Number.isNaN(valorPontos)) {
        return res.status(400).json({ error: 'Informe uma quantidade de XP diferente de zero.' });
    }
    if (!motivo || !motivo.trim()) {
        return res.status(400).json({ error: 'Informe o motivo do lançamento de XP.' });
    }

    try {
        await pool.query('BEGIN');

        const categoria = valorPontos > 0 ? 'bonus_manual' : 'penalidade_manual';

        await pool.query(
            `INSERT INTO xp_historico (operador_id, processo_id, pontos, categoria, motivo)
             VALUES ($1, NULL, $2, $3, $4)`,
            [id, valorPontos, categoria, motivo.trim()]
        );

        const updateRes = await pool.query(
            `UPDATE operadores
             SET xp_acumulado = GREATEST(0, COALESCE(xp_acumulado, 0) + $1)
             WHERE id = $2
             RETURNING id, nome, xp_acumulado`,
            [valorPontos, id]
        );

        if (updateRes.rowCount === 0) {
            await pool.query('ROLLBACK');
            return res.status(404).json({ error: 'Aluno não encontrado.' });
        }

        await pool.query('COMMIT');
        res.json({
            message: `${valorPontos > 0 ? '+' : ''}${valorPontos} XP aplicado para ${updateRes.rows[0].nome}!`,
            aluno: updateRes.rows[0]
        });
    } catch (err) {
        await pool.query('ROLLBACK');
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// ENGENHARIA (PEÇAS E PROCESSOS)
// ==========================================
app.get('/api/projetos/:id/engenharia', async (req, res) => {
    try {
        const pecas = await pool.query(`SELECT pe.id, pe.nome, pe.pos FROM pecas pe JOIN estampos e ON pe.estampo_id = e.id WHERE e.projeto_id = $1 ORDER BY pe.pos ASC`, [req.params.id]);
        for (let peca of pecas.rows) {
            const processos = await pool.query(`SELECT id, ordem_execucao, nome_operacao, tempo_planejado_min, maquina_sugerida FROM processos WHERE peca_id = $1 ORDER BY ordem_execucao ASC`, [peca.id]);
            peca.processos = processos.rows;
        }
        res.json(pecas.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/processos/:id', async (req, res) => {
    try {
        const { ordem_execucao, nome_operacao, tempo_planejado_min, maquina_sugerida } = req.body;
        await pool.query(`UPDATE processos SET ordem_execucao = $1, nome_operacao = $2, tempo_planejado_min = $3, maquina_sugerida = $4 WHERE id = $5`, [ordem_execucao, nome_operacao, tempo_planejado_min, maquina_sugerida, req.params.id]);
        res.json({ message: 'Processo atualizado' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/pecas', async (req, res) => {
    try {
        const { estampo_id, projeto_id, nome, pos } = req.body;
        let idFinal = estampo_id || projeto_id;
        let checarEstampo = await pool.query('SELECT id FROM estampos WHERE id = $1', [idFinal]);
        if (checarEstampo.rows.length === 0) checarEstampo = await pool.query('SELECT id FROM estampos WHERE projeto_id = $1', [idFinal]);
        if (checarEstampo.rows.length === 0) {
            const novoEstampo = await pool.query('INSERT INTO estampos (projeto_id, nome, tipo) VALUES ($1, $2, $3) RETURNING id', [idFinal, nome || 'Estampo Padrão', 'Outro']);
            idFinal = novoEstampo.rows[0].id;
        } else {
            idFinal = checarEstampo.rows[0].id;
        }
        const resultado = await pool.query('INSERT INTO pecas (estampo_id, nome, pos, tratamento_termico) VALUES ($1, $2, $3, $4) RETURNING *', [idFinal, nome, pos, 'N/A']);
        res.status(201).json({ message: 'Peça cadastrada com sucesso!', peca: resultado.rows[0] });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/pecas/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { nome } = req.body;
        await pool.query('UPDATE pecas SET nome = $1 WHERE id = $2', [nome, id]);
        res.json({ message: "Peça atualizada com sucesso!" });
    } catch (err) {
        console.error("Erro ao atualizar peça:", err);
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/processos', async (req, res) => {
    try {
        await pool.query('INSERT INTO processos (peca_id, ordem_execucao, nome_operacao, tempo_planejado_min, maquina_sugerida) VALUES ($1, $2, $3, $4, $5)', [req.body.peca_id, req.body.ordem_execucao, req.body.nome_operacao, req.body.tempo_planejado_min, req.body.maquina_sugerida]);
        res.json({ message: 'Processo cadastrado' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/pecas/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM pecas WHERE id = $1', [req.params.id]);
        res.json({ message: 'Peça removida' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/processos/:id', async (req, res) => {
    try {
        await pool.query("DELETE FROM apontamentos WHERE processo_id = $1", [req.params.id]);
        await pool.query("DELETE FROM processos WHERE id = $1", [req.params.id]);
        res.json({ message: "Processo e seus apontamentos excluídos com sucesso!" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

cron.schedule('0 16 * * *', async () => {
    try {
        await pool.query(`UPDATE apontamentos SET data_hora_fim = CURRENT_TIMESTAMP WHERE data_hora_fim IS NULL`);
    } catch (error) { console.error('Erro no cron:', error); }
}, { scheduled: true, timezone: "America/Sao_Paulo" });

app.put('/api/projetos/:id/status', async (req, res) => {
    try {
        const result = await pool.query('UPDATE projetos SET status = $1, data_conclusao = COALESCE($2, data_conclusao) WHERE id = $3 RETURNING *', [req.body.status, req.body.data_conclusao || null, req.params.id]);
        res.json(result.rows[0]);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put(['/api/projetos/:id', '/api/projetos/:id/editar'], async (req, res) => {
    try {
        const { nome, tipo, data_inicio, data_fim, data_conclusao, status, imagem } = req.body;
        await pool.query(
            `UPDATE projetos SET nome = COALESCE($1, nome), data_inicio = COALESCE($2, data_inicio), data_fim = COALESCE($3, data_fim), data_conclusao = COALESCE($4, data_conclusao), status = COALESCE($5, status), imagem = COALESCE($6, imagem) WHERE id = $7`,
            [nome || null, data_inicio || null, data_fim || null, data_conclusao || null, status || null, imagem || null, req.params.id]
        );
        if (tipo) {
            await pool.query(`UPDATE estampos SET nome = COALESCE($1, nome), tipo = COALESCE($2, tipo) WHERE projeto_id = $3`, [nome || null, tipo || null, req.params.id]);
        }
        res.json({ message: "Projeto atualizado!" });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ==========================================
// ROTAS DE ESTOQUE (MATERIAIS E COMPONENTES)
// ==========================================
app.get('/api/estoque', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM estoque_itens ORDER BY categoria, descricao ASC');
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/estoque', async (req, res) => {
    try {
        const { codigo_interno, descricao, categoria, especificacao, estoque_minimo } = req.body;
        const result = await pool.query(
            `INSERT INTO estoque_itens (codigo_interno, descricao, categoria, especificacao, unidade_medida, estoque_minimo) 
             VALUES ($1, $2, $3, $4, 'Unid', $5) RETURNING *`,
            [codigo_interno || null, descricao, categoria, especificacao, estoque_minimo || 0]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        if (err.code === '23505') return res.status(400).json({ error: 'Já existe um item com este código interno.' });
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/estoque/:id', async (req, res) => {
    try {
        const { codigo_interno, descricao, categoria, especificacao, estoque_minimo } = req.body;
        await pool.query(
            `UPDATE estoque_itens 
             SET codigo_interno = $1, descricao = $2, categoria = $3, especificacao = $4, estoque_minimo = $5 
             WHERE id = $6`,
            [codigo_interno || null, descricao, categoria, especificacao, estoque_minimo || 0, req.params.id]
        );
        res.json({ message: 'Item atualizado com sucesso!' });
    } catch (err) {
        if (err.code === '23505') return res.status(400).json({ error: 'Já existe um item com este código interno.' });
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/estoque/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM estoque_itens WHERE id = $1', [req.params.id]);
        res.json({ message: 'Item excluído com sucesso!' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/estoque/movimentar', async (req, res) => {
    const { item_id, tipo_movimento, quantidade, operador_id, projeto_id, observacao } = req.body;

    try {
        await pool.query('BEGIN');

        await pool.query(
            `INSERT INTO estoque_movimentacoes (item_id, tipo_movimento, quantidade, operador_id, projeto_id, observacao) 
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [item_id, tipo_movimento, quantidade, operador_id || null, projeto_id || null, observacao]
        );

        const sinal = tipo_movimento === 'Entrada' ? '+' : '-';
        await pool.query(
            `UPDATE estoque_itens SET quantidade_atual = quantidade_atual ${sinal} $1 WHERE id = $2`,
            [quantidade, item_id]
        );

        await pool.query('COMMIT');
        res.json({ message: `Movimentação de ${tipo_movimento} realizada com sucesso!` });
    } catch (err) {
        await pool.query('ROLLBACK');
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/estoque/movimentacoes', async (req, res) => {
    try {
        const query = `
            SELECT 
                TO_CHAR(m.data_hora, 'DD/MM/YYYY HH24:MI') AS "Data e Hora",
                i.codigo_interno AS "Código",
                i.descricao AS "Material",
                m.tipo_movimento AS "Movimento",
                m.quantidade AS "Qtd",
                i.unidade_medida AS "Unid",
                COALESCE(o.nome, 'Não informado') AS "Operador/Aluno",
                COALESCE(p.nome, 'Estoque Geral') AS "Projeto Destino",
                COALESCE(m.observacao, '-') AS "Observação"
            FROM estoque_movimentacoes m
            JOIN estoque_itens i ON m.item_id = i.id
            LEFT JOIN operadores o ON m.operador_id = o.id
            LEFT JOIN projetos p ON m.projeto_id = p.id
            ORDER BY m.data_hora DESC;
        `;
        const result = await pool.query(query);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// LOGIN UNIFICADO (PROFESSOR E ALUNO)
// ==========================================
app.post('/api/auth/login', async (req, res) => {
    const { tipo, senha, cracha } = req.body;

    // 1. Login do Professor
    if (!tipo || tipo === 'professor') {
        const senhaCorreta = process.env.ADMIN_PASSWORD;
        if (!senhaCorreta) {
            return res.status(500).json({ error: 'ADMIN_PASSWORD não configurada no servidor.' });
        }
        if (senha === senhaCorreta) {
            return res.json({
                perfil: 'professor',
                adminKey: senhaCorreta,
                usuario: { id: 0, nome: 'Professor' }
            });
        }
        return res.status(401).json({ error: 'Senha de professor incorreta.' });
    }

    // 2. Login do Aluno (Crachá + Senha)
    if (tipo === 'aluno') {
        try {
            const result = await pool.query(
                'SELECT id, nome, senha, COALESCE(xp_acumulado, 0) AS xp FROM operadores WHERE id = $1',
                [cracha]
            );
            if (result.rows.length === 0) {
                return res.status(404).json({ error: 'Crachá não encontrado.' });
            }
            const aluno = result.rows[0];
            if (String(aluno.senha) !== String(senha)) {
                return res.status(401).json({ error: 'Senha incorreta.' });
            }
            return res.json({
                perfil: 'aluno',
                usuario: { id: aluno.id, nome: aluno.nome, xp: aluno.xp }
            });
        } catch (err) {
            return res.status(500).json({ error: err.message });
        }
    }

    res.status(400).json({ error: 'Tipo de login inválido.' });
});

// ==========================================
// RANKING COM MÉTRICAS DE CONQUISTAS (BADGES)
// ==========================================
app.get('/api/ranking', async (req, res) => {
    try {
        const turma_id = req.query.turma_id || await getTurmaAtiva();
        const result = await pool.query(`
            SELECT 
                o.id, 
                o.nome, 
                o.foto,
                COALESCE(o.xp_acumulado, 0) AS xp,
                FLOOR(COALESCE(o.xp_acumulado, 0) / 100) + 1 AS nivel,
                MAX(pr.maquina_sugerida) AS maquina_atual,
                MAX(pr.nome_operacao) AS operacao_atual,
                (SELECT COUNT(*)::int FROM xp_historico x WHERE x.operador_id = o.id AND x.categoria = 'operacao') AS ops_concluidas,
                (SELECT COUNT(*)::int FROM xp_historico x WHERE x.operador_id = o.id AND x.categoria = 'eficiencia') AS ops_no_prazo,
                (SELECT COUNT(*)::int FROM xp_historico x WHERE x.operador_id = o.id AND x.categoria = '5s') AS total_5s,
                (SELECT COUNT(*)::int FROM xp_historico x WHERE x.operador_id = o.id AND x.categoria = 'qualidade') AS ops_sem_ocorrencia
            FROM operadores o
            LEFT JOIN apontamentos a ON o.id = a.operador_id AND a.data_hora_fim IS NULL
            LEFT JOIN processos pr ON a.processo_id = pr.id
            WHERE o.turma_id = $1
            GROUP BY o.id, o.nome, o.foto, o.xp_acumulado
            ORDER BY COALESCE(o.xp_acumulado, 0) DESC, o.nome ASC
        `, [turma_id]);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// ATUALIZAR FOTO DE PERFIL DO ALUNO
// ==========================================
app.put('/api/operadores/:id/foto', async (req, res) => {
    const { id } = req.params;
    const { foto } = req.body;
    try {
        await pool.query('UPDATE operadores SET foto = $1 WHERE id = $2', [foto || null, id]);
        res.json({ message: 'Foto atualizada com sucesso!' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.listen(port, () => { console.log(`Servidor rodando na porta ${port}`); });