
const NOME_SISTEMA = 'Baú de Saber';
/* AUTENTICAÇÃO POR CÓDIGO DE E-MAIL */
function chaveEmailAcesso_(email) {
  const bytes=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(email).toLowerCase(),Utilities.Charset.UTF_8);
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/g,'');
}
function autorizarEnvioDeEmails() {
  return 'Autorização de envio de e-mails verificada. Cota diária disponível: ' + MailApp.getRemainingDailyQuota();
}

function solicitarCodigoAcesso(emailInformado) {
  const email=String(emailInformado||'').trim().toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Informe um endereço de e-mail válido.');
  const cache=CacheService.getScriptCache(), chave=chaveEmailAcesso_(email);
  const resposta={sucesso:true,mensagem:'Se houver um cadastro ativo com esse e-mail, enviaremos um código de acesso.'};
  if(cache.get('BAU_OTP_RATE_'+chave)) return resposta;
  cache.put('BAU_OTP_RATE_'+chave,'1',60);
  const registro=obterAba_('Usuários').getDataRange().getValues().slice(1).find(l=>String(l[2]||'').trim().toLowerCase()===email&&valorAtivo_(l[4]));
  if(!registro) return resposta;
  const aleatorio=Utilities.getUuid().replace(/\D/g,'').slice(0,8);
  const codigo=String((Number(aleatorio)%900000)+100000);
  const hash=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,email+':'+codigo,Utilities.Charset.UTF_8);
  cache.put('BAU_OTP_'+chave,Utilities.base64EncodeWebSafe(hash),600);
  cache.put('BAU_OTP_TRIES_'+chave,'0',600);
  try{MailApp.sendEmail({to:email,subject:'Seu código de acesso ao Baú de Saber',body:'Olá, '+String(registro[1]||'participante')+'!\n\nSeu código de acesso é: '+codigo+'\n\nEle expira em 10 minutos e só pode ser utilizado uma vez. Se você não solicitou este acesso, ignore esta mensagem.\n\nBaú de Saber — Explore. Aprenda. Evolua.',name:'Baú de Saber'});}
  catch(e){cache.remove('BAU_OTP_'+chave);throw new Error('Não foi possível enviar o e-mail agora. Tente novamente mais tarde.');}
  return resposta;
}
function validarCodigoAcesso(emailInformado,codigoInformado) {
  const email=String(emailInformado||'').trim().toLowerCase(),codigo=String(codigoInformado||'').trim();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!/^\d{6}$/.test(codigo)) throw new Error('E-mail ou código inválido.');
  const cache=CacheService.getScriptCache(),chave=chaveEmailAcesso_(email),guardado=cache.get('BAU_OTP_'+chave);
  if(!guardado) throw new Error('Código expirado ou inexistente. Solicite um novo código.');
  const tentativas=Number(cache.get('BAU_OTP_TRIES_'+chave)||0);
  if(tentativas>=5){cache.remove('BAU_OTP_'+chave);throw new Error('Limite de tentativas atingido. Solicite um novo código.');}
  const digest=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,email+':'+codigo,Utilities.Charset.UTF_8);
  if(Utilities.base64EncodeWebSafe(digest)!==guardado){cache.put('BAU_OTP_TRIES_'+chave,String(tentativas+1),600);throw new Error('Código incorreto. Confira a mensagem recebida e tente novamente.');}
  cache.remove('BAU_OTP_'+chave);cache.remove('BAU_OTP_TRIES_'+chave);
  const registro=obterAba_('Usuários').getDataRange().getValues().slice(1).find(l=>String(l[2]||'').trim().toLowerCase()===email&&valorAtivo_(l[4]));
  if(!registro) throw new Error('Este cadastro não está ativo. Procure a administração.');
  const token=Utilities.getUuid().replace(/-/g,'')+Utilities.getUuid().replace(/-/g,'');
  cache.put('BAU_AUTH_'+token,email,21600);
  return {sucesso:true,token:token,usuario:{nome:String(registro[1]||'Participante'),perfil:String(registro[3]||'ALUNO').toUpperCase()}};
}


const EMAIL_MASTER = 'lucasmjesus.93@gmail.com';
const PROPRIEDADE_PLANILHA = 'BAU_DE_SABER_PLANILHA_ID';

/* =====================================================
   ACESSO E FUNÇÕES GERAIS
===================================================== */

function doGet() {
  const template = HtmlService.createTemplateFromFile('Index');
  template.tomTicoImage = obterImagemTomTico_();

  return template.evaluate()
    .setTitle(NOME_SISTEMA)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function obterImagemTomTico_() {
  const cache = CacheService.getScriptCache();
  const chave = 'TOM_TICO_HERO_BASE64_V1';
  const armazenada = cache.get(chave);
  if (armazenada) return armazenada;

  const url = 'https://raw.githubusercontent.com/lucasmjesus93/baudesaber/main/assets/tom-tico-hero.jpg';
  const resposta = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  if (resposta.getResponseCode() !== 200) {
    throw new Error('Não foi possível carregar a ilustração de Tom e Tico.');
  }

  const base64 = Utilities.base64Encode(resposta.getBlob().getBytes());
  cache.put(chave, base64, 21600);
  return base64;
}

function obterPlanilha_() {
  const id = PropertiesService.getScriptProperties()
    .getProperty(PROPRIEDADE_PLANILHA);

  if (!id) {
    throw new Error('Banco de dados não configurado.');
  }

  return SpreadsheetApp.openById(id);
}

function obterEmailAtual_(token) {
  const email=CacheService.getScriptCache().get('BAU_AUTH_'+String(token||''));
  if(!email) throw new Error('Sua sessão expirou. Entre novamente com seu e-mail.');
  return String(email).trim().toLowerCase();
}

function valorAtivo_(valor) {
  return valor === true ||
    ['TRUE', 'SIM', '1'].includes(String(valor).trim().toUpperCase());
}

function gerarId_() {
  return Utilities.getUuid();
}

function obterUsuarioAtual_(token) {
  const email = obterEmailAtual_(token);
  const aba = obterPlanilha_().getSheetByName('Usuários');

  if (!aba) throw new Error('A aba Usuários não foi encontrada.');

  const dados = aba.getDataRange().getValues();

  const registro = dados.slice(1).find(linha =>
    String(linha[2] || '').trim().toLowerCase() === email &&
    valorAtivo_(linha[4])
  );

  if (!registro) {
    throw new Error(
      'Seu e-mail (' + email + ') não está cadastrado como usuário ativo.'
    );
  }

  return {
    id: String(registro[0]),
    nome: String(registro[1] || 'Usuário'),
    email: email,
    perfil: String(registro[3] || 'ALUNO').toUpperCase()
  };
}

/**
 * Consulta o cadastro corporativo do administrador da plataforma.
 * A identidade vem exclusivamente da sessão validada no servidor.
 */
function usuarioEhAdministradorPlataforma_(email) {
  const endereco = String(email || '').trim().toLowerCase();
  if (!endereco) return false;
  const ss = obterPlanilha_();
  const contas = ss.getSheetByName('BS_Accounts');
  const admins = ss.getSheetByName('BS_PlatformAdministrators');
  if (!contas || !admins || contas.getLastRow() < 2 || admins.getLastRow() < 2) return false;

  const accountRows = contas.getRange(2, 1, contas.getLastRow() - 1, 5).getValues();
  const matches = accountRows.filter(r =>
    String(r[2] || '').trim().toLowerCase() === endereco &&
    String(r[4] || '').trim().toUpperCase() === 'ACTIVE'
  );
  if (matches.length !== 1) return false;

  const accountId = String(matches[0][0]);
  const now = new Date();
  const adminRows = admins.getRange(2, 1, admins.getLastRow() - 1, 8).getValues();
  return adminRows.some(r => {
    if (String(r[1] || '') !== accountId ||
        String(r[2] || '').trim().toUpperCase() !== 'ACTIVE') return false;
    const start = r[3] ? new Date(r[3]) : null;
    const end = r[4] ? new Date(r[4]) : null;
    return (!start || (!isNaN(start.getTime()) && start <= now)) &&
      (!end || (!isNaN(end.getTime()) && end >= now));
  });
}

function usuarioPodeAdministrar_(usuario) {
  return usuario.email === EMAIL_MASTER ||
    usuarioEhAdministradorPlataforma_(usuario.email) ||
    ['MASTER', 'ADMIN', 'TREINADOR'].includes(usuario.perfil);
}

function exigirAdministrador_(token) {
  const usuario = obterUsuarioAtual_(token);

  if (!usuarioPodeAdministrar_(usuario)) {
    throw new Error('Você não possui permissão para executar esta ação.');
  }

  return usuario;
}

function exigirGestaoUsuarios_(token) {
  const usuario = obterUsuarioAtual_(token);

  if (usuario.email !== EMAIL_MASTER &&
      !usuarioEhAdministradorPlataforma_(usuario.email) &&
      !['MASTER', 'ADMIN'].includes(usuario.perfil)) {
    throw new Error('A gestão de participantes é restrita aos administradores.');
  }

  return usuario;
}

function obterContextoInicial(token) {
  const usuario = obterUsuarioAtual_(token);

  const administradorPlataforma = usuarioEhAdministradorPlataforma_(usuario.email);

  return {
    usuario: usuario,
    administrador: usuarioPodeAdministrar_(usuario),
    administradorPlataforma: administradorPlataforma
  };
}

function obterAba_(nome) {
  const aba = obterPlanilha_().getSheetByName(nome);
  if (!aba) throw new Error('A aba "' + nome + '" não foi encontrada.');
  return aba;
}

function localizarLinhaPorId_(aba, id) {
  const dados = aba.getDataRange().getValues();

  for (let i = 1; i < dados.length; i++) {
    if (String(dados[i][0]) === String(id)) {
      return i + 1;
    }
  }

  return -1;
}

/* =====================================================
   CONFIGURAÇÃO INICIAL
   NÃO EXECUTAR NOVAMENTE
===================================================== */

function configurarBaudeSaber() {
  throw new Error('A configuração inicial está bloqueada para proteger os dados existentes.');
  const propriedades = PropertiesService.getScriptProperties();
  let id = propriedades.getProperty(PROPRIEDADE_PLANILHA);
  let planilha;

  if (id) {
    planilha = SpreadsheetApp.openById(id);
  } else {
    planilha = SpreadsheetApp.create('Baú de Saber - Banco de Dados');
    propriedades.setProperty(PROPRIEDADE_PLANILHA, planilha.getId());
  }

  const estruturas = {
    'Usuários': [
      'ID', 'Nome', 'Email', 'Perfil', 'Ativo', 'Criado em'
    ],
    'Treinamentos': [
      'ID', 'Título', 'Descrição', 'Categoria', 'Ativo',
      'Criado por', 'Criado em'
    ],
    'Aulas': [
      'ID', 'Treinamento ID', 'Título', 'Conteúdo', 'Ordem',
      'Ativo', 'Módulo', 'Versão do conteúdo', 'Criado em'
    ],
    'Progresso': [
      'ID', 'Email do aluno', 'Treinamento ID',
      'Aula ID', 'Status', 'Atualizado em'
    ]
  };

  Object.entries(estruturas).forEach(([nome, cabecalhos]) => {
    let aba = planilha.getSheetByName(nome);

    if (!aba) aba = planilha.insertSheet(nome);

    if (aba.getLastRow() === 0) {
      aba.getRange(1, 1, 1, cabecalhos.length)
        .setValues([cabecalhos]);
    } else {
      cabecalhos.forEach((titulo, indice) => {
        const celula = aba.getRange(1, indice + 1);
        if (!celula.getValue()) celula.setValue(titulo);
      });
    }

    aba.setFrozenRows(1);
    aba.getRange(1, 1, 1, cabecalhos.length).setFontWeight('bold');
    aba.autoResizeColumns(1, cabecalhos.length);
  });

  return planilha.getUrl();
}

function cadastrarAdministradorMaster() {
  throw new Error('Esta rotina administrativa está desativada na aplicação publicada.');
  const aba = obterAba_('Usuários');
  const dados = aba.getDataRange().getValues();

  for (let i = 1; i < dados.length; i++) {
    if (String(dados[i][2] || '').trim().toLowerCase() === EMAIL_MASTER) {
      aba.getRange(i + 1, 4).setValue('MASTER');
      aba.getRange(i + 1, 5).setValue(true);
      return 'Administrador master atualizado.';
    }
  }

  aba.appendRow([
    gerarId_(), 'Administrador Master', EMAIL_MASTER,
    'MASTER', true, new Date()
  ]);

  return 'Administrador master cadastrado.';
}

/* =====================================================
   TREINAMENTOS — CONSULTA
===================================================== */

function listarTreinamentos(token) {
  obterUsuarioAtual_(token);
  const abaT = obterAba_('Treinamentos');
  const abaA = obterAba_('Aulas');

  const treinamentos = abaT.getDataRange().getValues().slice(1);
  const aulas = abaA.getDataRange().getValues().slice(1);

  return treinamentos
    .filter(t => t[0] && valorAtivo_(t[4]))
    .map(t => ({
      id: String(t[0]),
      titulo: String(t[1] || ''),
      descricao: String(t[2] || ''),
      categoria: String(t[3] || 'Geral'),
      quantidadeAulas: aulas.filter(a =>
        String(a[1]) === String(t[0]) && valorAtivo_(a[5])
      ).length
    }));
}

function listarTreinamentosAdministracao(token) {
  exigirAdministrador_(token);

  const abaT = obterAba_('Treinamentos');
  const abaA = obterAba_('Aulas');

  const treinamentos = abaT.getDataRange().getValues().slice(1);
  const aulas = abaA.getDataRange().getValues().slice(1);

  return treinamentos
    .filter(t => t[0])
    .map(t => ({
      id: String(t[0]),
      titulo: String(t[1] || ''),
      descricao: String(t[2] || ''),
      categoria: String(t[3] || 'Geral'),
      ativo: valorAtivo_(t[4]),
      quantidadeAulas: aulas.filter(a =>
        String(a[1]) === String(t[0]) && valorAtivo_(a[5])
      ).length,
      totalAulas: aulas.filter(a =>
        String(a[1]) === String(t[0])
      ).length
    }));
}

/* =====================================================
   TREINAMENTOS — CADASTRO, EDIÇÃO E STATUS
===================================================== */

function cadastrarTreinamento(dados, token) {
  exigirAdministrador_(token);

  if (!dados || !String(dados.titulo || '').trim() ||
      !String(dados.descricao || '').trim()) {
    throw new Error('Preencha o título e a descrição.');
  }

  const titulo = String(dados.titulo).trim();
  const descricao = String(dados.descricao).trim();
  const categoria = String(dados.categoria || 'Geral').trim();

  if (titulo.length > 150 || descricao.length > 2000) {
    throw new Error('O título ou a descrição ultrapassou o limite permitido.');
  }

  const usuario = obterUsuarioAtual_(token);
  const id = gerarId_();

  obterAba_('Treinamentos').appendRow([
    id, titulo, descricao, categoria, true, usuario.email, new Date()
  ]);

  return { sucesso: true, mensagem: 'Treinamento cadastrado.', id: id };
}

function editarTreinamento(dados, token) {
  exigirAdministrador_(token);

  if (!dados || !dados.id || !String(dados.titulo || '').trim()) {
    throw new Error('Informe o treinamento e seu título.');
  }

  const aba = obterAba_('Treinamentos');
  const linha = localizarLinhaPorId_(aba, dados.id);

  if (linha < 0) throw new Error('Treinamento não encontrado.');

  const titulo = String(dados.titulo).trim();
  const descricao = String(dados.descricao || '').trim();
  const categoria = String(dados.categoria || 'Geral').trim();

  if (titulo.length > 150 || descricao.length > 2000) {
    throw new Error('O título ou a descrição ultrapassou o limite permitido.');
  }

  aba.getRange(linha, 2, 1, 3)
    .setValues([[titulo, descricao, categoria]]);

  return { sucesso: true, mensagem: 'Treinamento atualizado.' };
}

function alterarStatusTreinamento(id, ativo, token) {
  exigirAdministrador_(token);

  const aba = obterAba_('Treinamentos');
  const linha = localizarLinhaPorId_(aba, id);

  if (linha < 0) throw new Error('Treinamento não encontrado.');

  aba.getRange(linha, 5).setValue(Boolean(ativo));

  return {
    sucesso: true,
    mensagem: ativo ? 'Treinamento reativado.' : 'Treinamento arquivado.'
  };
}

function excluirTreinamento(id, token) {
  exigirAdministrador_(token);

  const aba = obterAba_('Treinamentos');
  const linha = localizarLinhaPorId_(aba, id);

  if (linha < 0) throw new Error('Treinamento não encontrado.');

  // Exclusão lógica: preserva treinamentos, aulas e histórico.
  aba.getRange(linha, 5).setValue(false);

  return {
    sucesso: true,
    mensagem: 'Treinamento excluído do catálogo. Os dados foram preservados.'
  };
}

function duplicarTreinamento(id, token) {
  exigirAdministrador_(token);

  const abaT = obterAba_('Treinamentos');
  const abaA = obterAba_('Aulas');

  const linha = localizarLinhaPorId_(abaT, id);
  if (linha < 0) throw new Error('Treinamento não encontrado.');

  const original = abaT.getRange(linha, 1, 1, 7).getValues()[0];
  const novoId = gerarId_();
  const usuario = obterUsuarioAtual_(token);

  abaT.appendRow([
    novoId,
    String(original[1]) + ' (cópia)',
    original[2],
    original[3],
    true,
    usuario.email,
    new Date()
  ]);

  const aulas = abaA.getDataRange().getValues().slice(1)
    .filter(a => String(a[1]) === String(id));

  const novasAulas = aulas.map(a => [
    gerarId_(),
    novoId,
    a[2],
    a[3],
    a[4],
    valorAtivo_(a[5]),
    a[6],
    a[7] || 1,
    new Date()
  ]);

  if (novasAulas.length) {
    abaA.getRange(
      abaA.getLastRow() + 1, 1, novasAulas.length, 9
    ).setValues(novasAulas);
  }

  return {
    sucesso: true,
    mensagem: 'Treinamento duplicado com suas aulas.',
    id: novoId
  };
}

/* =====================================================
   TREINAMENTO E CONTEÚDO PARA ALUNO
===================================================== */

function obterTreinamentoParaAluno(treinamentoId, token) {
  obterUsuarioAtual_(token);
  if (!treinamentoId) throw new Error('Treinamento não informado.');

  const abaT = obterAba_('Treinamentos');
  const abaA = obterAba_('Aulas');

  const treinamento = abaT.getDataRange().getValues().slice(1).find(t =>
    String(t[0]) === String(treinamentoId) && valorAtivo_(t[4])
  );

  if (!treinamento) throw new Error('Treinamento não encontrado ou inativo.');

  const aulas = abaA.getDataRange().getValues().slice(1)
    .filter(a =>
      String(a[1]) === String(treinamentoId) && valorAtivo_(a[5])
    )
    .sort((a, b) => Number(a[4] || 0) - Number(b[4] || 0));

  const usuario = obterUsuarioAtual_(token);
  const progresso = obterAba_('Progresso').getDataRange().getValues().slice(1);
  const aulasConcluidas = progresso
    .filter(p =>
      String(p[1] || '').trim().toLowerCase() === usuario.email &&
      String(p[2]) === String(treinamentoId) &&
      String(p[4] || '').toUpperCase() === 'CONCLUIDA'
    )
    .map(p => String(p[3]));

  const concluidasSet = new Set(aulasConcluidas);
  const grupos = {};

  aulas.forEach(a => {
    const modulo = String(a[6] || 'Conteúdo geral');

    if (!grupos[modulo]) {
      grupos[modulo] = { titulo: modulo, aulas: [] };
    }

    grupos[modulo].aulas.push({
      id: String(a[0]),
      titulo: String(a[2] || ''),
      ordem: Number(a[4] || 0),
      concluida: concluidasSet.has(String(a[0]))
    });
  });

  return {
    id: String(treinamento[0]),
    titulo: String(treinamento[1] || ''),
    descricao: String(treinamento[2] || ''),
    categoria: String(treinamento[3] || 'Geral'),
    totalAulas: aulas.length,
    aulasConcluidas: aulasConcluidas,
    modulos: Object.values(grupos)
  };
}

function obterConteudoAula(treinamentoId, aulaId, token) {
  obterUsuarioAtual_(token);
  const aba = obterAba_('Aulas');
  const dados = aba.getDataRange().getValues();

  const aula = dados.slice(1).find(a =>
    String(a[0]) === String(aulaId) &&
    String(a[1]) === String(treinamentoId) &&
    valorAtivo_(a[5])
  );

  if (!aula) throw new Error('Aula não encontrada ou indisponível.');

  let conteudo;
  try {
    conteudo = JSON.parse(String(aula[3] || ''));
  } catch (e) {
    conteudo = String(aula[3] || '');
  }

  return {
    id: String(aula[0]),
    treinamentoId: String(aula[1]),
    titulo: String(aula[2] || ''),
    modulo: String(aula[6] || 'Conteúdo geral'),
    conteudo: conteudo
  };
}

/* =====================================================
   GESTÃO DE AULAS
===================================================== */

function listarAulasAdministracao(treinamentoId, token) {
  exigirAdministrador_(token);

  const aulas = obterAba_('Aulas').getDataRange().getValues().slice(1);

  return aulas
    .filter(a => String(a[1]) === String(treinamentoId))
    .sort((a, b) => Number(a[4] || 0) - Number(b[4] || 0))
    .map(a => ({
      id: String(a[0]),
      titulo: String(a[2] || ''),
      ordem: Number(a[4] || 0),
      ativo: valorAtivo_(a[5]),
      modulo: String(a[6] || 'Conteúdo geral')
    }));
}

function alterarStatusAula(aulaId, ativo, token) {
  exigirAdministrador_(token);

  const aba = obterAba_('Aulas');
  const linha = localizarLinhaPorId_(aba, aulaId);

  if (linha < 0) throw new Error('Aula não encontrada.');

  aba.getRange(linha, 6).setValue(Boolean(ativo));

  return {
    sucesso: true,
    mensagem: ativo ? 'Aula reativada.' : 'Aula desativada.'
  };
}

function editarAula(dados, token) {
  exigirAdministrador_(token);

  if (!dados || !dados.id || !String(dados.titulo || '').trim()) {
    throw new Error('Informe o título da aula.');
  }

  const aba = obterAba_('Aulas');
  const linha = localizarLinhaPorId_(aba, dados.id);

  if (linha < 0) throw new Error('Aula não encontrada.');

  const titulo = String(dados.titulo).trim();
  const modulo = String(dados.modulo || 'Conteúdo geral').trim();

  aba.getRange(linha, 3).setValue(titulo);
  aba.getRange(linha, 7).setValue(modulo);

  return { sucesso: true, mensagem: 'Aula atualizada.' };
}

function reordenarAula(aulaId, novaOrdem, token) {
  exigirAdministrador_(token);

  const ordem = Number(novaOrdem);
  if (!Number.isFinite(ordem) || ordem < 1) {
    throw new Error('Informe uma posição válida.');
  }

  const aba = obterAba_('Aulas');
  const linha = localizarLinhaPorId_(aba, aulaId);

  if (linha < 0) throw new Error('Aula não encontrada.');

  aba.getRange(linha, 5).setValue(ordem);

  return { sucesso: true, mensagem: 'Ordem da aula atualizada.' };
}

/* =====================================================
   USUÁRIOS
===================================================== */

function cadastrarUsuario(dados, token) {
  exigirGestaoUsuarios_(token);

  if (!dados || !String(dados.nome || '').trim() ||
      !String(dados.email || '').trim()) {
    throw new Error('Informe o nome e o e-mail.');
  }

  const nome = String(dados.nome).trim();
  const email = String(dados.email).trim().toLowerCase();
  const perfil = String(dados.perfil || 'ALUNO').toUpperCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Informe um e-mail válido.');
  }

  if (!['ALUNO', 'TREINADOR', 'ADMIN'].includes(perfil)) {
    throw new Error('Perfil inválido.');
  }

  if (email === EMAIL_MASTER && perfil !== 'ADMIN') {
    throw new Error('O administrador master não pode perder seu perfil.');
  }

  const aba = obterAba_('Usuários');
  const dadosExistentes = aba.getDataRange().getValues();

  const indice = dadosExistentes.findIndex((linha, i) =>
    i > 0 && String(linha[2] || '').trim().toLowerCase() === email
  );

  if (indice > 0) {
    aba.getRange(indice + 1, 2).setValue(nome);
    aba.getRange(indice + 1, 4).setValue(perfil);
    aba.getRange(indice + 1, 5).setValue(true);

    return { sucesso: true, mensagem: 'Cadastro atualizado e ativado.' };
  }

  aba.appendRow([
    gerarId_(), nome, email, perfil, true, new Date()
  ]);

  return { sucesso: true, mensagem: 'Usuário cadastrado.' };
}

function listarUsuariosAdministracao(token) {
  exigirGestaoUsuarios_(token);

  return obterAba_('Usuários').getDataRange().getValues().slice(1)
    .filter(u => u[0])
    .map(u => ({
      id: String(u[0]),
      nome: String(u[1] || ''),
      email: String(u[2] || ''),
      perfil: String(u[3] || 'ALUNO'),
      ativo: valorAtivo_(u[4])
    }));
}

function alterarStatusUsuario(id, ativo, token) {
  exigirGestaoUsuarios_(token);

  const aba = obterAba_('Usuários');
  const linha = localizarLinhaPorId_(aba, id);

  if (linha < 0) throw new Error('Usuário não encontrado.');

  const email = String(aba.getRange(linha, 3).getValue())
    .trim().toLowerCase();

  if (email === EMAIL_MASTER && !ativo) {
    throw new Error('O administrador master não pode ser desativado.');
  }

  aba.getRange(linha, 5).setValue(Boolean(ativo));

  return {
    sucesso: true,
    mensagem: ativo ? 'Usuário ativado.' : 'Usuário desativado.'
  };
}

function editarUsuario(dados, token) {
  exigirGestaoUsuarios_(token);

  if (!dados || !dados.id || !String(dados.nome || '').trim()) {
    throw new Error('Informe o usuário e o nome.');
  }

  const aba = obterAba_('Usuários');
  const linha = localizarLinhaPorId_(aba, dados.id);

  if (linha < 0) throw new Error('Usuário não encontrado.');

  const perfil = String(dados.perfil || 'ALUNO').toUpperCase();

  if (!['ALUNO', 'TREINADOR', 'ADMIN'].includes(perfil)) {
    throw new Error('Perfil inválido.');
  }

  const email = String(aba.getRange(linha, 3).getValue())
    .trim().toLowerCase();

  if (email === EMAIL_MASTER && perfil !== 'ADMIN') {
    throw new Error('Não é possível alterar o perfil do administrador master.');
  }

  aba.getRange(linha, 2).setValue(String(dados.nome).trim());
  aba.getRange(linha, 4).setValue(perfil);

  return { sucesso: true, mensagem: 'Usuário atualizado.' };
}

/* =====================================================
   PROGRESSO
===================================================== */

function registrarAulaConcluida(treinamentoId, aulaId, token) {
  const usuario = obterUsuarioAtual_(token);
  const abaAulas = obterAba_('Aulas');
  const abaProgresso = obterAba_('Progresso');

  const aula = abaAulas.getDataRange().getValues().slice(1).find(a =>
    String(a[0]) === String(aulaId) &&
    String(a[1]) === String(treinamentoId) &&
    valorAtivo_(a[5])
  );

  if (!aula) throw new Error('Não foi possível localizar esta aula.');

  const progresso = abaProgresso.getDataRange().getValues();

  const jaConcluida = progresso.slice(1).some(p =>
    String(p[1] || '').trim().toLowerCase() === usuario.email &&
    String(p[2]) === String(treinamentoId) &&
    String(p[3]) === String(aulaId) &&
    String(p[4]).toUpperCase() === 'CONCLUIDA'
  );

  if (!jaConcluida) {
    abaProgresso.appendRow([
      gerarId_(), usuario.email, String(treinamentoId),
      String(aulaId), 'CONCLUIDA', new Date()
    ]);
  }

  return {
    sucesso: true,
    mensagem: jaConcluida
      ? 'Esta aula já estava concluída.'
      : 'Aula concluída. Seu progresso foi atualizado.'
  };
}

function obterMeuProgresso(token) {
  const usuario = obterUsuarioAtual_(token);
  const planilha = obterPlanilha_();

  const treinamentos = planilha.getSheetByName('Treinamentos')
    .getDataRange().getValues().slice(1);

  const aulas = planilha.getSheetByName('Aulas')
    .getDataRange().getValues().slice(1);

  const progresso = planilha.getSheetByName('Progresso')
    .getDataRange().getValues().slice(1);

  const ativos = treinamentos.filter(t => t[0] && valorAtivo_(t[4]));
  const aulasAtivas = aulas.filter(a => a[0] && valorAtivo_(a[5]));

  const concluidas = progresso.filter(p =>
    String(p[1] || '').trim().toLowerCase() === usuario.email &&
    String(p[4] || '').toUpperCase() === 'CONCLUIDA'
  );

  const idsConcluidos = new Set(concluidas.map(p => String(p[3])));

  const totalAulas = aulasAtivas.length;
  const totalConcluidas = aulasAtivas.filter(a =>
    idsConcluidos.has(String(a[0]))
  ).length;

  const lista = ativos.map(t => {
    const aulasT = aulasAtivas.filter(a => String(a[1]) === String(t[0]));
    const feitas = aulasT.filter(a => idsConcluidos.has(String(a[0]))).length;
    const total = aulasT.length;
    const percentual = total ? Math.round(feitas / total * 100) : 0;

    return {
      id: String(t[0]),
      titulo: String(t[1] || ''),
      totalAulas: total,
      aulasConcluidas: feitas,
      percentual: percentual,
      status: total === 0 ? 'Aguardando aulas' :
        percentual === 100 ? 'Jornada concluída' :
        feitas > 0 ? 'Em andamento' : 'Ainda não iniciado'
    };
  });

  return {
    totalTreinamentos: ativos.length,
    aulasConcluidas: totalConcluidas,
    totalAulas: totalAulas,
    percentualGeral: totalAulas
      ? Math.round(totalConcluidas / totalAulas * 100) : 0,
    treinamentos: lista
  };
}

/* =====================================================
   IMPORTAÇÃO JSON
===================================================== */

function prepararEstruturaImportacao(token) {
  exigirAdministrador_(token);

  const aba = obterAba_('Aulas');
  const cabecalhos = {
    7: 'Módulo',
    8: 'Versão do conteúdo',
    9: 'Criado em'
  };

  Object.entries(cabecalhos).forEach(([coluna, titulo]) => {
    const celula = aba.getRange(1, Number(coluna));
    if (!celula.getValue()) celula.setValue(titulo);
  });

  aba.setFrozenRows(1);
  return 'Estrutura de importação preparada.';
}

function interpretarConteudoJSON_(texto) {
  if (!texto || typeof texto !== 'string') {
    throw new Error('O arquivo está vazio.');
  }

  if (texto.length > 500000) {
    throw new Error('O arquivo ultrapassou o limite de 500 KB.');
  }

  let dados;
  try {
    dados = JSON.parse(texto);
  } catch (e) {
    throw new Error('O arquivo não contém um JSON válido.');
  }

  if (!dados || Number(dados.schemaVersion) !== 1) {
    throw new Error('Versão incompatível. Esperada: schemaVersion 1.');
  }

  if (!Array.isArray(dados.modules) || !dados.modules.length) {
    throw new Error('O arquivo precisa conter pelo menos um módulo.');
  }

  let totalAulas = 0;

  dados.modules.forEach((modulo, im) => {
    const nome = String(modulo.title || '').trim();

    if (!nome) throw new Error('O módulo ' + (im + 1) + ' está sem título.');

    if (!Array.isArray(modulo.lessons) || !modulo.lessons.length) {
      throw new Error('O módulo "' + nome + '" não possui aulas.');
    }

    modulo.lessons.forEach(aula => {
      const titulo = String(aula.title || '').trim();

      if (!titulo) throw new Error('Existe uma aula sem título.');
      if (!Array.isArray(aula.objectives) || !aula.objectives.length) {
        throw new Error('A aula "' + titulo + '" precisa de objetivos.');
      }
      if (!String(aula.introduction || '').trim()) {
        throw new Error('A aula "' + titulo + '" precisa de introdução.');
      }
      if (!Array.isArray(aula.sections) || !aula.sections.length) {
        throw new Error('A aula "' + titulo + '" precisa de seções.');
      }

      aula.sections.forEach(secao => {
        if (!String(secao.heading || '').trim() ||
            !String(secao.body || '').trim()) {
          throw new Error('Existe uma seção incompleta na aula "' + titulo + '".');
        }
      });

      const atividade = typeof aula.activity === 'string'
        ? aula.activity
        : aula.activity && aula.activity.description;

      if (!String(atividade || '').trim()) {
        throw new Error('A aula "' + titulo + '" precisa de atividade.');
      }

      if (!String(aula.summary || '').trim()) {
        throw new Error('A aula "' + titulo + '" precisa de resumo.');
      }

      if (!aula.assessment ||
          !Array.isArray(aula.assessment.questions) ||
          !aula.assessment.questions.length) {
        throw new Error('A aula "' + titulo + '" precisa de avaliação.');
      }

      aula.assessment.questions.forEach((q, i) => {
        if (!String(q.question || '').trim() ||
            !Array.isArray(q.options) || q.options.length < 2 ||
            !Number.isInteger(q.correctAnswer) ||
            q.correctAnswer < 0 ||
            q.correctAnswer >= q.options.length ||
            !String(q.explanation || '').trim()) {
          throw new Error(
            'Questão ' + (i + 1) + ' incompleta na aula "' + titulo + '".'
          );
        }
      });

      totalAulas++;
    });
  });

  return {
    schemaVersion: 1,
    modules: dados.modules,
    totalModulos: dados.modules.length,
    totalAulas: totalAulas
  };
}

function validarConteudoJSON(texto, token) {
  exigirAdministrador_(token);

  const dados = interpretarConteudoJSON_(texto);

  return {
    sucesso: true,
    totalModulos: dados.totalModulos,
    totalAulas: dados.totalAulas,
    modulos: dados.modules.map(m => ({
      titulo: m.title,
      aulas: m.lessons.map(a => a.title)
    }))
  };
}

function importarConteudoJSON(treinamentoId, texto, token) {
  exigirAdministrador_(token);

  if (!treinamentoId) throw new Error('Selecione um treinamento.');

  const dados = interpretarConteudoJSON_(texto);
  const abaT = obterAba_('Treinamentos');
  const abaA = obterAba_('Aulas');

  const treinamento = abaT.getDataRange().getValues().slice(1).find(t =>
    String(t[0]) === String(treinamentoId) && valorAtivo_(t[4])
  );

  if (!treinamento) throw new Error('Treinamento não encontrado ou inativo.');

  prepararEstruturaImportacao(token);

  const bloqueio = LockService.getScriptLock();
  bloqueio.waitLock(30000);

  try {
    const existentes = abaA.getDataRange().getValues().slice(1);

    let ordem = existentes
      .filter(a => String(a[1]) === String(treinamentoId))
      .reduce((maior, a) => Math.max(maior, Number(a[4]) || 0), 0) + 1;

    const linhas = [];

    dados.modules.forEach(modulo => {
      modulo.lessons.forEach(aula => {
        linhas.push([
          gerarId_(),
          String(treinamentoId),
          String(aula.title).trim(),
          JSON.stringify(aula),
          ordem++,
          true,
          String(modulo.title),
          1,
          new Date()
        ]);
      });
    });

    abaA.getRange(
      abaA.getLastRow() + 1, 1, linhas.length, 9
    ).setValues(linhas);

    return {
      sucesso: true,
      mensagem: 'Conteúdo importado com sucesso!',
      treinamento: String(treinamento[1]),
      totalModulos: dados.totalModulos,
      totalAulas: dados.totalAulas
    };
  } finally {
    bloqueio.releaseLock();
  }
}

/* =====================================================
   DIAGNÓSTICO
===================================================== */

function testarIdentidadeAdministrador(token) {
  return obterEmailAtual_(token);
}

function podeGerenciarTreinamentos(token) {
  try {
    return usuarioPodeAdministrar_(obterUsuarioAtual_(token));
  } catch (e) {
    return false;
  }
}
