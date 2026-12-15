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

const connectionString = process.env.DATABASE_URL || 'postgresql://postgres.qvttpmwhvaokwmefafle:gestaoferramentaria@aws-0-us-west-2.pooler.supabase.com:5432/postgres';

const pool = new Pool({
    connectionString: connectionString,
    ssl: { rejectUnauthorized: false }
});

// ==========================================
// FUNÇÃO INTELIGENTE: Pega a turma ativa
// ==========================================
const getTurmaAtiva = async () => {
    const res = await pool.query('SELECT id FROM turmas WHERE ativa = true LIMIT 1');
    return res.rows.length > 0 ? res.rows[0].id : 1;
};

// ==========================================
// ROTAS DE TURMAS / SEMESTRES (NOVO)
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
        // Ao criar uma turma nova, desativa as antigas e ativa a nova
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
                 
                -- CONTA APENAS AS CONCLUÍDAS (Ignorando letras maiúsculas e acentos)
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
        const { nome, data_inicio, data_fim, tipo, turma_id } = req.body; 
        const idTurmaFinal = turma_id || await getTurmaAtiva();

        if (!nome || !data_inicio || !tipo) return res.status(400).json({ error: 'Dados obrigatórios faltando.' });

        const resultProjeto = await pool.query(
            'INSERT INTO projetos (nome, data_inicio, data_fim, turma_id) VALUES ($1, $2, $3, $4) RETURNING *', 
            [nome, data_inicio, data_fim || null, idTurmaFinal]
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
        const result = await pool.query('INSERT INTO apontamentos (processo_id, operador_id, data_hora_inicio) VALUES ($1, $2, CURRENT_TIMESTAMP) RETURNING *', [req.body.processo_id, req.body.operador_id]);
        res.json({ message: 'Operação iniciada', apontamento: result.rows[0] });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/apontamentos/finalizar', async (req, res) => {
    try {
        const result = await pool.query(`UPDATE apontamentos SET data_hora_fim = CURRENT_TIMESTAMP, ocorrencia = $3 WHERE processo_id = $1 AND operador_id = $2 AND data_hora_fim IS NULL RETURNING *`, [req.body.processo_id, req.body.operador_id, req.body.ocorrencia || null]); 
        if (result.rowCount === 0) return res.status(403).json({ error: 'Operação não encontrada.' });
        res.json({ message: 'Operação finalizada!', apontamento: result.rows[0] });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ROTA PARA PAUSAR OU FINALIZAR UMA OPERAÇÃO (100%)
app.post('/api/apontamentos/finalizar', async (req, res) => {
    try {
        const { processo_id, operador_id, ocorrencia, concluido } = req.body;

        // 1. Encontra o apontamento aberto deste aluno nesta máquina e regista a hora de fim
        const resultApontamento = await pool.query(`
            UPDATE apontamentos 
            SET data_hora_fim = CURRENT_TIMESTAMP 
            WHERE processo_id = $1 
              AND operador_id = $2 
              AND data_hora_fim IS NULL 
            RETURNING *
        `, [processo_id, operador_id]);

        // Se não encontrou nenhum apontamento a rodar para este crachá
        if (resultApontamento.rowCount === 0) {
            return res.status(400).json({ error: "Nenhum apontamento a decorrer encontrado para este crachá nesta operação." });
        }

        // 2. Se o aluno digitou alguma ocorrência (ferramenta partida, etc.), guarda na base de dados
        if (ocorrencia && ocorrencia.trim() !== '') {
            await pool.query(`
                INSERT INTO ocorrencias (projeto, peca, operacao, operador, ocorrencia, data_registro) 
                VALUES (
                    (SELECT proj.nome FROM projetos proj JOIN estampos est ON proj.id = est.projeto_id JOIN pecas pec ON est.id = pec.estampo_id JOIN processos pr ON pec.id = pr.peca_id WHERE pr.id = $1),
                    (SELECT pec.nome FROM pecas pec JOIN processos pr ON pec.id = pr.peca_id WHERE pr.id = $1),
                    (SELECT nome_operacao FROM processos WHERE id = $1),
                    (SELECT nome FROM operadores WHERE id = $2),
                    $3,
                    CURRENT_TIMESTAMP
                )
            `, [processo_id, operador_id, ocorrencia]);
        }

        // 3. Se o aluno clicou no botão verde de "100%", atualiza o status da peça inteira
        if (concluido) {
            await pool.query(`
                UPDATE processos 
                SET status = 'Concluído' 
                WHERE id = $1
            `, [processo_id]);
        }

        res.json({ message: "Ação registada com sucesso!" });

    } catch (err) {
        console.error("Erro ao pausar/finalizar a operação:", err);
        res.status(500).json({ error: "Erro interno no servidor ao tentar parar a máquina." });
    }
});


// ==========================================
// ROTA: Encerrar Apontamento 100% (COM AUTO-APONTAMENTO E XP)
// ==========================================
app.put('/api/apontamentos/finalizar-100', async (req, res) => {
    const { processo_id, operador_id, ocorrencia } = req.body;
    try {
        // Descobre qual era o tempo planejado da operação (será usado para o XP e para o Auto-apontamento)
        const procQuery = await pool.query('SELECT tempo_planejado_min FROM processos WHERE id = $1', [processo_id]);
        const tempoPlanejado = procQuery.rows[0]?.tempo_planejado_min || 1;

        // 1. Tenta parar o cronômetro caso o aluno tenha dado o Play antes
        const result = await pool.query(`
            UPDATE apontamentos 
            SET data_hora_fim = CURRENT_TIMESTAMP, ocorrencia = $3
            WHERE processo_id = $1 AND operador_id = $2 AND data_hora_fim IS NULL
            RETURNING id
        `, [processo_id, operador_id, ocorrencia || null]);

        // 2. SE O ALUNO CLICOU DIRETO EM 100% (Esqueceu de dar o Play)
        if (result.rowCount === 0) {
            // Cria um apontamento retroativo instantâneo com o tempo perfeito!
            await pool.query(`
                INSERT INTO apontamentos (processo_id, operador_id, data_hora_inicio, data_hora_fim, ocorrencia)
                VALUES ($1, $2, CURRENT_TIMESTAMP - (CAST($3 AS NUMERIC) * INTERVAL '1 minute'), CURRENT_TIMESTAMP, $4)
            `, [processo_id, operador_id, tempoPlanejado, ocorrencia || null]);
        }

        // 3. Marca a operação como Concluída no roteiro
        await pool.query(`UPDATE processos SET status = 'Concluído' WHERE id = $1`, [processo_id]);

        // ==========================================
        // 4. GAMIFICAÇÃO: INJEÇÃO DE XP NO ALUNO
        // ==========================================
        const xpGanho = 10; // NOVA REGRA: Fixo 10 XP por cada operação concluída
        
        await pool.query(`
            UPDATE operadores 
            SET xp_acumulado = COALESCE(xp_acumulado, 0) + $1 
            WHERE id = $2
        `, [xpGanho, operador_id]);

        res.json({ message: `Operação 100% concluída! Aluno ganhou ${xpGanho} XP!` });
    } catch (error) {
        console.error("Erro no 100%:", error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/apontamentos/manual', async (req, res) => {
    try {
        await pool.query(`INSERT INTO apontamentos (processo_id, operador_id, data_hora_inicio, data_hora_fim) VALUES ($1, $2, $3, $4)`, [req.body.processo_id, req.body.operador_id, req.body.data_hora_inicio, req.body.data_hora_fim]);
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
                    -- Numera os cliques do mesmo aluno, na mesma operação, no mesmo dia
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
                WHERE a.rn = 1 -- A MÁGICA AQUI: Pega apenas o clique 1 e descarta os duplos cliques!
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
        
        // Filtro opcional por aluno
        if (operador_id && operador_id !== 'todos') {
            query += ` AND tr.operador_id_reg = $2`;
            params.push(operador_id);
        }
        
        // Agrupa pelos nomes para evitar duplicatas vindas da tabela de engenharia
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
// ROTA 8: Status Ao Vivo dos Alunos (AGORA ORDENADO POR XP!)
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
// ALUNOS (FILTRADO POR TURMA)
// ==========================================
app.get('/api/operadores', async (req, res) => {
    try {
        const turma_id = req.query.turma_id || await getTurmaAtiva();
        const result = await pool.query('SELECT * FROM operadores WHERE turma_id = $1 ORDER BY nome ASC', [turma_id]);
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/operadores', async (req, res) => {
    try {
        const { id, nome, turma_id } = req.body;
        const idTurmaFinal = turma_id || await getTurmaAtiva();
        const result = await pool.query('INSERT INTO operadores (id, nome, turma_id) VALUES ($1, $2, $3) RETURNING *', [id, nome, idTurmaFinal]);
        res.json(result.rows[0]);
    } catch (err) {
        if (err.code === '23505') return res.status(400).json({ error: 'Este crachá já está cadastrado.' });
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/operadores/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM operadores WHERE id = $1', [req.params.id]);
        res.json({ message: 'Aluno removido' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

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
        // 1º PASSO: Apaga todos os apontamentos (horas/xp) vinculados a esse processo
        await pool.query("DELETE FROM apontamentos WHERE processo_id = $1", [req.params.id]);
        
        // 2º PASSO: Agora sim, apaga o processo com segurança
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
// ROTA: Editar Nome do Aluno (Operador)
// ==========================================
app.put('/api/operadores/:id', async (req, res) => {
    const { id } = req.params;
    const { nome } = req.body;

    if (!nome || !nome.trim()) {
        return res.status(400).json({ error: "O nome não pode ficar vazio." });
    }

    try {
        await pool.query(
            'UPDATE operadores SET nome = $1 WHERE id = $2',
            [nome.trim(), id]
        );
        res.json({ message: "Nome do aluno atualizado com sucesso!" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ROTA PARA EDITAR NOME DA PEÇA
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

// ROTA PARA EDITAR PROCESSO
app.put('/api/processos/:id', async (req, res) => {
    try {
        const { id } = req.params;
        // Pega os dados que o Front-end enviou. Se o seu front-end envia minutos em vez de horas, 
        // ajuste os nomes dos campos conforme o seu Axios
        const { nome_operacao, maquina_sugerida, tempo_estimado_horas, tempo_planejado_min } = req.body;
        
        // Exemplo genérico atualizando nome e máquina:
        await pool.query(
            'UPDATE processos SET nome_operacao = $1, maquina_sugerida = $2 WHERE id = $3', 
            [nome_operacao, maquina_sugerida, id]
        );
        
        res.json({ message: "Processo atualizado com sucesso!" });
    } catch (err) {
        console.error("Erro ao atualizar processo:", err);
        res.status(500).json({ error: err.message });
    }
});



// ==========================================
// ROTAS DE ESTOQUE (MATERIAIS E COMPONENTES)
// ==========================================

// 1. Listar todo o estoque
app.get('/api/estoque', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM estoque_itens ORDER BY categoria, descricao ASC');
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// 2. Cadastrar novo material/componente
app.post('/api/estoque', async (req, res) => {
    try {
        const { codigo_interno, descricao, categoria, especificacao, estoque_minimo } = req.body;
        
        // Forçamos 'Unid' como unidade de medida conforme sua regra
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


// 2.1 Editar material do estoque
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

// 2.2 Excluir material do estoque
app.delete('/api/estoque/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM estoque_itens WHERE id = $1', [req.params.id]);
        res.json({ message: 'Item excluído com sucesso!' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});



// 3. Movimentar Estoque (Entrada ou Saída Inteligente)
app.post('/api/estoque/movimentar', async (req, res) => {
    const { item_id, tipo_movimento, quantidade, operador_id, projeto_id, observacao } = req.body;
    
    try {
        await pool.query('BEGIN'); // Inicia uma transação segura (Kardex + Saldo)
        
        // Salva o registro no histórico de movimentações
        await pool.query(
            `INSERT INTO estoque_movimentacoes (item_id, tipo_movimento, quantidade, operador_id, projeto_id, observacao) 
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [item_id, tipo_movimento, quantidade, operador_id || null, projeto_id || null, observacao]
        );

        // Atualiza a quantidade na tabela principal somando ou subtraindo
        const sinal = tipo_movimento === 'Entrada' ? '+' : '-';
        await pool.query(
            `UPDATE estoque_itens SET quantidade_atual = quantidade_atual ${sinal} $1 WHERE id = $2`,
            [quantidade, item_id]
        );

        await pool.query('COMMIT'); // Salva as duas operações juntas
        res.json({ message: `Movimentação de ${tipo_movimento} realizada com sucesso!` });
    } catch (err) { 
        await pool.query('ROLLBACK'); // Desfaz se algo der errado, evitando falhas no saldo
        res.status(500).json({ error: err.message }); 
    }
});

// 4. Relatório de Movimentações (Kardex)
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
// ROTA DE LOGIN UNIFICADA (PROFESSOR E ALUNO)
// ==========================================
app.post('/api/auth/login', async (req, res) => {
    const { tipo, senha, cracha } = req.body;

    // 1. LOGIN DO PROFESSOR
    if (tipo === 'professor') {
        const senhaCorreta = process.env.ADMIN_PASSWORD || 'sua_senha_atual';
        if (senha === senhaCorreta) {
            return res.json({
                perfil: 'professor',
                usuario: { id: 0, nome: 'Professor' }
            });
        }
        return res.status(401).json({ error: 'Senha de professor incorreta.' });
    }

    // 2. LOGIN DO ALUNO (Pelo ID do Crachá)
    if (tipo === 'aluno') {
        try {
            const result = await pool.query(
                'SELECT id, nome, COALESCE(xp_acumulado, 0) AS xp FROM operadores WHERE id = $1',
                [cracha]
            );
            if (result.rows.length === 0) {
                return res.status(404).json({ error: 'Crachá não encontrado na turma atual.' });
            }
            return res.json({
                perfil: 'aluno',
                usuario: result.rows[0]
            });
        } catch (err) {
            return res.status(500).json({ error: err.message });
        }
    }

    res.status(400).json({ error: 'Tipo de login inválido.' });
});

app.get('/api/ranking', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT id, nome, COALESCE(xp_acumulado, 0) AS xp
            FROM operadores
            ORDER BY xp DESC, nome ASC
        `);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// 1. LOGIN UNIFICADO (PROFESSOR E ALUNO)
// ==========================================
app.post('/api/auth/login', async (req, res) => {
    const { tipo, senha, cracha } = req.body;

    // Login do Professor (se tipo não vier, mantém compatibilidade com o login antigo)
    if (!tipo || tipo === 'professor') {
        const senhaCorreta = process.env.ADMIN_PASSWORD || 'sua_senha_atual';
        if (senha === senhaCorreta) {
            return res.json({
                perfil: 'professor',
                usuario: { id: 0, nome: 'Professor' }
            });
        }
        return res.status(401).json({ error: 'Senha de professor incorreta.' });
    }

    // Login do Aluno (Crachá + Senha)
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
// 2. CADASTRAR ALUNO (COM SENHA INICIAL)
// ==========================================
// Na sua rota POST /api/operadores existente, inclua a coluna senha:
app.post('/api/operadores', async (req, res) => {
    const { id, nome, senha } = req.body;
    const senhaFinal = senha && senha.trim() !== '' ? senha.trim() : '1234';
    try {
        const turma_id = await getTurmaAtiva();
        await pool.query(
            'INSERT INTO operadores (id, nome, senha, turma_id) VALUES ($1, $2, $3, $4)',
            [id, nome, senhaFinal, turma_id]
        );
        res.json({ message: 'Aluno cadastrado com sucesso!' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// 3. EDITAR NOME OU REDEFINIR SENHA DO ALUNO
// ==========================================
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

// ==========================================
// 1. LOGIN UNIFICADO (PROFESSOR E ALUNO)
// ==========================================
app.post('/api/auth/login', async (req, res) => {
    const { tipo, senha, cracha } = req.body;

    // Login do Professor (se tipo não vier, mantém compatibilidade com o login antigo)
    if (!tipo || tipo === 'professor') {
        const senhaCorreta = process.env.ADMIN_PASSWORD || 'sua_senha_atual';
        if (senha === senhaCorreta) {
            return res.json({
                perfil: 'professor',
                usuario: { id: 0, nome: 'Professor' }
            });
        }
        return res.status(401).json({ error: 'Senha de professor incorreta.' });
    }

    // Login do Aluno (Crachá + Senha)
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
// 2. CADASTRAR ALUNO (COM SENHA INICIAL)
// ==========================================
// Na sua rota POST /api/operadores existente, inclua a coluna senha:
app.post('/api/operadores', async (req, res) => {
    const { id, nome, senha } = req.body;
    const senhaFinal = senha && senha.trim() !== '' ? senha.trim() : '1234';
    try {
        const turma_id = await getTurmaAtiva();
        await pool.query(
            'INSERT INTO operadores (id, nome, senha, turma_id) VALUES ($1, $2, $3, $4)',
            [id, nome, senhaFinal, turma_id]
        );
        res.json({ message: 'Aluno cadastrado com sucesso!' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// 3. EDITAR NOME OU REDEFINIR SENHA DO ALUNO
// ==========================================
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


app.listen(port, () => { console.log(`Servidor rodando na porta ${port}`); });