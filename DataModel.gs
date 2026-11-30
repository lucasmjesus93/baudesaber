/**
 * BAU DE SABER — MODELO CORPORATIVO V1 (GOOGLE SHEETS)
 *
 * Esta camada cria estruturas paralelas, sem alterar as abas legadas:
 * Usuários, Treinamentos, Aulas e Progresso.
 *
 * IMPORTANTE:
 * - Não executa migração de dados.
 * - Não apaga, renomeia ou modifica abas existentes.
 * - Só cria abas BS_* ausentes e seus cabeçalhos.
 * - Execução manual pelo editor do Apps Script; funções privadas (_)
 *   não ficam disponíveis para chamadas pelo navegador.
 *
 * Decisões de arquitetura:
 * - Google Sheets permanece como armazenamento nesta fase.
 * - Uma conta por e-mail pode ter vínculos em várias empresas.
 * - Treinamentos podem pertencer à plataforma ou a uma empresa.
 * - Conteúdo compartilhado é representado por owner_type=PLATFORM
 *   e visibilidade controlada; treinamentos de empresa usam COMPANY.
 */

const BS_SCHEMA_VERSION_ = 1;

const BS_CORPORATE_TABLES_ = {
  'BS_Schema': [
    'schema_version', 'applied_at', 'description'
  ],
  'BS_CorporateGroups': [
    'id', 'name', 'status', 'created_at', 'updated_at'
  ],
  'BS_Companies': [
    'id', 'name', 'legal_name', 'document', 'status',
    'created_at', 'updated_at'
  ],
  'BS_GroupCompanies': [
    'id', 'group_id', 'company_id', 'created_at'
  ],
  'BS_Persons': [
    'id', 'full_name', 'status', 'created_at', 'updated_at',
    'legacy_user_id'
  ],
  'BS_Accounts': [
    'id', 'person_id', 'email', 'auth_provider', 'status',
    'created_at', 'updated_at', 'legacy_email'
  ],
  'BS_CompanyMemberships': [
    'id', 'company_id', 'person_id', 'employee_code', 'status',
    'starts_at', 'ends_at', 'created_at', 'updated_at',
    'legacy_user_id'
  ],
  'BS_OrganizationalUnits': [
    'id', 'company_id', 'parent_id', 'name', 'unit_type',
    'status', 'created_at', 'updated_at'
  ],
  'BS_EmploymentAssignments': [
    'id', 'membership_id', 'organizational_unit_id', 'position_title',
    'starts_at', 'ends_at', 'is_primary', 'status', 'created_at'
  ],
  'BS_Teams': [
    'id', 'company_id', 'name', 'description', 'status',
    'created_at', 'updated_at'
  ],
  'BS_TeamMembers': [
    'id', 'team_id', 'employment_assignment_id',
    'starts_at', 'ends_at', 'status', 'created_at'
  ],
  'BS_Roles': [
    'id', 'company_id', 'name', 'description', 'is_system',
    'status', 'created_at', 'updated_at'
  ],
  'BS_Permissions': [
    'id', 'permission_key', 'name', 'description', 'module',
    'created_at'
  ],
  'BS_RolePermissions': [
    'id', 'role_id', 'permission_id', 'scope_type',
    'scope_id', 'inheritance', 'created_at'
  ],
  'BS_UserRoleAssignments': [
    'id', 'company_membership_id', 'role_id', 'starts_at',
    'ends_at', 'status', 'granted_by_account_id', 'created_at'
  ],
  'BS_Trainings': [
    'id', 'owner_type', 'owner_company_id', 'title', 'description',
    'category', 'status', 'visibility', 'created_by_account_id',
    'current_version', 'created_at', 'updated_at', 'legacy_training_id'
  ],
  'BS_TrainingCompanyAccess': [
    'id', 'training_id', 'company_id', 'access_type',
    'granted_by_account_id', 'created_at', 'ends_at'
  ],
  'BS_TrainingModules': [
    'id', 'training_id', 'title', 'description', 'position',
    'status', 'created_at', 'updated_at', 'legacy_module_name'
  ],
  'BS_Lessons': [
    'id', 'training_module_id', 'title', 'content_json', 'position',
    'status', 'current_version', 'created_at', 'updated_at',
    'legacy_lesson_id'
  ],
  'BS_TrainingVersions': [
    'id', 'training_id', 'version_number', 'title_snapshot',
    'description_snapshot', 'status', 'published_at',
    'created_by_account_id', 'created_at'
  ],
  'BS_LessonVersions': [
    'id', 'lesson_id', 'version_number', 'content_json',
    'created_by_account_id', 'created_at'
  ],
  'BS_TrainingAuthors': [
    'id', 'training_id', 'company_membership_id',
    'author_role', 'created_at'
  ],
  'BS_LearningPrograms': [
    'id', 'company_id', 'name', 'description', 'status',
    'created_by_account_id', 'created_at', 'updated_at'
  ],
  'BS_TrainingCampaigns': [
    'id', 'company_id', 'training_id', 'program_id', 'title',
    'is_mandatory', 'starts_at', 'due_at', 'status',
    'created_by_account_id', 'created_at', 'updated_at'
  ],
  'BS_CampaignTargets': [
    'id', 'campaign_id', 'target_type', 'target_id', 'created_at'
  ],
  'BS_Enrollments': [
    'id', 'campaign_id', 'company_membership_id', 'training_id',
    'training_version', 'assigned_at', 'due_at', 'status',
    'completed_at', 'created_at', 'legacy_progress_email'
  ],
  'BS_LessonProgress': [
    'id', 'enrollment_id', 'lesson_id', 'lesson_version',
    'status', 'started_at', 'completed_at', 'updated_at',
    'legacy_progress_id'
  ],
  'BS_CompanySettings': [
    'id', 'company_id', 'setting_key', 'setting_value_json',
    'updated_at'
  ],
  'BS_Notifications': [
    'id', 'company_id', 'account_id', 'notification_type',
    'title', 'message', 'read_at', 'created_at'
  ],
  'BS_AuditLogs': [
    'id', 'company_id', 'actor_account_id', 'action',
    'resource_type', 'resource_id', 'details_json', 'created_at'
  ],
  'BS_PlatformAdministrators': [
    'id', 'account_id', 'status', 'starts_at', 'ends_at',
    'granted_by_account_id', 'created_at', 'notes'
  ]
};

/**
 * Diagnóstico somente leitura. Executar manualmente no editor.
 * Retorna a situação das abas corporativas e das abas legadas.
 */
function diagnosticarModeloCorporativo_() {
  const planilha = obterPlanilha_();
  const nomes = planilha.getSheets().map(s => s.getName());

  const corporativo = Object.keys(BS_CORPORATE_TABLES_).map(nome => {
    const aba = planilha.getSheetByName(nome);
    return {
      aba: nome,
      existe: Boolean(aba),
      registros: aba ? Math.max(0, aba.getLastRow() - 1) : 0,
      colunasEsperadas: BS_CORPORATE_TABLES_[nome].length
    };
  });

  const legado = ['Usuários', 'Treinamentos', 'Aulas', 'Progresso'].map(nome => {
    const aba = planilha.getSheetByName(nome);
    return {
      aba: nome,
      existe: Boolean(aba),
      registros: aba ? Math.max(0, aba.getLastRow() - 1) : 0
    };
  });

  return {
    versaoModelo: BS_SCHEMA_VERSION_,
    planilha: planilha.getName(),
    abasLegadas: legado,
    abasCorporativas: corporativo,
    abasNaoClassificadas: nomes.filter(nome =>
      !['Usuários', 'Treinamentos', 'Aulas', 'Progresso', 'Página1'].includes(nome) &&
      !Object.prototype.hasOwnProperty.call(BS_CORPORATE_TABLES_, nome)
    )
  };
}

/**
 * Prepara a estrutura corporativa sem tocar nos dados antigos.
 * Executar manualmente no editor do Apps Script, nunca pelo navegador.
 *
 * Se a aba já existir, não altera seus cabeçalhos nem seus registros.
 */
function prepararModeloCorporativo_() {
  const planilha = obterPlanilha_();
  const criadas = [];
  const existentes = [];

  Object.keys(BS_CORPORATE_TABLES_).forEach(nome => {
    let aba = planilha.getSheetByName(nome);

    if (aba) {
      existentes.push(nome);
      return;
    }

    aba = planilha.insertSheet(nome);
    const cabecalhos = BS_CORPORATE_TABLES_[nome];
    aba.getRange(1, 1, 1, cabecalhos.length).setValues([cabecalhos]);
    aba.setFrozenRows(1);
    aba.getRange(1, 1, 1, cabecalhos.length).setFontWeight('bold');
    aba.autoResizeColumns(1, cabecalhos.length);
    criadas.push(nome);
  });

  const abaSchema = planilha.getSheetByName('BS_Schema');
  const dadosSchema = abaSchema.getDataRange().getValues();
  const versaoExiste = dadosSchema.slice(1).some(linha =>
    Number(linha[0]) === BS_SCHEMA_VERSION_
  );

  if (!versaoExiste) {
    abaSchema.appendRow([
      BS_SCHEMA_VERSION_,
      new Date(),
      'Estrutura corporativa inicial criada; dados legados preservados.'
    ]);
  }

  return {
    sucesso: true,
    versao: BS_SCHEMA_VERSION_,
    abasCriadas: criadas,
    abasJaExistentesSemAlteracao: existentes,
    mensagem: 'Estrutura preparada. Nenhum dado legado foi migrado ou alterado.'
  };
}


/**
 * Ponto de entrada público para diagnóstico somente leitura no editor.
 * Não cria abas, não altera células e não modifica dados.
 */
function executarDiagnosticoModeloCorporativo() {
  const resultado = diagnosticarModeloCorporativo_();
  console.log(JSON.stringify(resultado, null, 2));
  return resultado;
}


/**
 * Ponto de entrada público para preparar as abas corporativas.
 * ATENÇÃO: cria abas BS_* ausentes na planilha original.
 * Não altera abas legadas nem migra registros.
 */
function prepararEstruturaCorporativa() {
  const resultado = prepararModeloCorporativo_();
  console.log(JSON.stringify(resultado, null, 2));
  return resultado;
}


/**
 * Validação pré-migração, estritamente somente leitura.
 * Não exibe dados pessoais e não altera nenhuma planilha.
 */
function executarPreValidacaoMigracao() {
  const ss = obterPlanilha_();
  const erros = [];
  const avisos = [];
  const specs = {
    'Usuários': ['ID','Nome','Email','Perfil','Ativo','Criado em'],
    'Treinamentos': ['ID','Título','Descrição','Categoria','Ativo','Criado por','Criado em'],
    'Aulas': ['ID','Treinamento ID','Título','Conteúdo','Ordem','Ativo','Módulo','Versão do conteúdo','Criado em'],
    'Progresso': ['ID','Email do aluno','Treinamento ID','Aula ID','Status','Atualizado em']
  };
  const legacy = {};
  Object.keys(specs).forEach(name => {
    const sh = ss.getSheetByName(name);
    if (!sh) { erros.push('Aba legada ausente: ' + name); return; }
    const values = sh.getDataRange().getValues();
    const actual = (values[0] || []).slice(0, specs[name].length).map(v => String(v).trim());
    if (!specs[name].every((v, i) => actual[i] === v)) erros.push('Cabeçalhos divergentes: ' + name);
    legacy[name] = values.slice(1).filter(row => row.some(v => v !== '' && v !== null));
  });
  let corporativasValidas = 0;
  Object.keys(BS_CORPORATE_TABLES_).forEach(name => {
    const sh = ss.getSheetByName(name);
    if (!sh) { erros.push('Aba corporativa ausente: ' + name); return; }
    const expected = BS_CORPORATE_TABLES_[name];
    const actual = sh.getRange(1, 1, 1, expected.length).getValues()[0].map(v => String(v).trim());
    if (!expected.every((v, i) => actual[i] === v)) erros.push('Cabeçalhos divergentes: ' + name);
    else corporativasValidas++;
  });
  if (Object.keys(legacy).length === 4) {
    const duplicateIds = (rows, label) => {
      const ids = rows.map(r => String(r[0] || '').trim()).filter(Boolean);
      const dupes = ids.length - new Set(ids).size;
      if (dupes) erros.push('IDs duplicados em ' + label + ': ' + dupes);
      if (rows.some(r => !String(r[0] || '').trim())) avisos.push('Registros sem ID em ' + label);
    };
    duplicateIds(legacy['Usuários'], 'Usuários');
    duplicateIds(legacy['Treinamentos'], 'Treinamentos');
    duplicateIds(legacy['Aulas'], 'Aulas');
    duplicateIds(legacy['Progresso'], 'Progresso');
    const trainingIds = new Set(legacy['Treinamentos'].map(r => String(r[0])));
    const lessonIds = new Set(legacy['Aulas'].map(r => String(r[0])));
    const orphanLessons = legacy['Aulas'].filter(r => r[0] && !trainingIds.has(String(r[1]))).length;
    const orphanProgressTraining = legacy['Progresso'].filter(r => r[0] && !trainingIds.has(String(r[2]))).length;
    const orphanProgressLesson = legacy['Progresso'].filter(r => r[0] && !lessonIds.has(String(r[3]))).length;
    if (orphanLessons) erros.push('Aulas sem treinamento correspondente: ' + orphanLessons);
    if (orphanProgressTraining) erros.push('Progressos sem treinamento correspondente: ' + orphanProgressTraining);
    if (orphanProgressLesson) erros.push('Progressos sem aula correspondente: ' + orphanProgressLesson);
    const emails = legacy['Usuários'].map(r => String(r[2] || '').trim().toLowerCase()).filter(Boolean);
    if (emails.length !== new Set(emails).size) avisos.push('Existem e-mails duplicados na base legada.');
  }
  const resumo = {
    usuarios: (legacy['Usuários'] || []).length,
    treinamentos: (legacy['Treinamentos'] || []).length,
    aulas: (legacy['Aulas'] || []).length,
    progresso: (legacy['Progresso'] || []).length,
    abasCorporativasValidadas: corporativasValidas
  };
  const result = {
    sucesso: erros.length === 0 && corporativasValidas === Object.keys(BS_CORPORATE_TABLES_).length,
    somenteLeitura: true,
    resumo: resumo,
    erros: erros,
    avisos: avisos,
    mensagem: erros.length ? 'Há pontos a corrigir antes da migração.' : 'Estrutura e integridade básica aprovadas; nenhum dado foi alterado.'
  };
  console.log(JSON.stringify(result, null, 2));
  return result;
}


/**
 * Plano detalhado da migração legada — somente leitura.
 * Analisa a correspondência entre usuários, treinamentos, aulas e progresso
 * e o modelo corporativo. Não grava, altera ou exclui qualquer dado.
 */
function executarPlanoMigracaoLegada() {
  const ss = obterPlanilha_();
  const ler = nome => ss.getSheetByName(nome).getDataRange().getValues().slice(1)
    .filter(linha => linha.some(v => v !== '' && v !== null));
  const usuarios = ler('Usuários');
  const treinamentos = ler('Treinamentos');
  const aulas = ler('Aulas');
  const progresso = ler('Progresso');

  const porPerfil = {};
  const emails = new Map();
  usuarios.forEach(u => {
    const perfil = String(u[3] || 'ALUNO').trim().toUpperCase();
    porPerfil[perfil] = (porPerfil[perfil] || 0) + 1;
    const email = String(u[2] || '').trim().toLowerCase();
    if (email) emails.set(email, (emails.get(email) || 0) + 1);
  });

  const idsTreinamentos = new Set(treinamentos.map(t => String(t[0])));
  const idsAulas = new Set(aulas.map(a => String(a[0])));
  const nomesModulos = new Map();
  const aulasSemJson = [];
  let jsonValido = 0;
  let jsonInvalido = 0;
  aulas.forEach(a => {
    const chave = String(a[1]) + '::' + String(a[6] || 'Conteúdo geral').trim();
    nomesModulos.set(chave, true);
    const conteudo = String(a[3] || '').trim();
    if (!conteudo) aulasSemJson.push(String(a[0]));
    else {
      try { JSON.parse(conteudo); jsonValido++; }
      catch (e) { jsonInvalido++; }
    }
  });

  const emailsCadastrados = new Set(usuarios.map(u =>
    String(u[2] || '').trim().toLowerCase()).filter(Boolean));
  const emailsSemCadastro = new Set();
  const statusProgresso = {};
  let progressoSemAula = 0;
  let progressoSemTreinamento = 0;
  progresso.forEach(p => {
    const email = String(p[1] || '').trim().toLowerCase();
    if (email && !emailsCadastrados.has(email)) emailsSemCadastro.add(email);
    const status = String(p[4] || 'SEM_STATUS').trim().toUpperCase();
    statusProgresso[status] = (statusProgresso[status] || 0) + 1;
    if (!idsAulas.has(String(p[3]))) progressoSemAula++;
    if (!idsTreinamentos.has(String(p[2]))) progressoSemTreinamento++;
  });

  const resultado = {
    sucesso: true,
    somenteLeitura: true,
    totais: {
      usuarios: usuarios.length,
      usuariosAtivos: usuarios.filter(u => valorAtivo_(u[4])).length,
      usuariosInativos: usuarios.filter(u => !valorAtivo_(u[4])).length,
      perfisLegados: porPerfil,
      emailsDuplicados: Array.from(emails.values()).filter(n => n > 1).length,
      treinamentos: treinamentos.length,
      treinamentosAtivos: treinamentos.filter(t => valorAtivo_(t[4])).length,
      treinamentosInativos: treinamentos.filter(t => !valorAtivo_(t[4])).length,
      modulosIdentificados: nomesModulos.size,
      aulas: aulas.length,
      aulasAtivas: aulas.filter(a => valorAtivo_(a[5])).length,
      aulasInativas: aulas.filter(a => !valorAtivo_(a[5])).length,
      conteudosJsonValidos: jsonValido,
      conteudosNaoJson: jsonInvalido,
      conteudosVazios: aulasSemJson.length,
      registrosProgresso: progresso.length,
      emailsDeProgressoSemUsuario: emailsSemCadastro.size,
      progressoSemAula: progressoSemAula,
      progressoSemTreinamento: progressoSemTreinamento,
      statusProgresso: statusProgresso
    },
    mapeamentoProposto: [
      'Usuários -> BS_Persons + BS_Accounts, preservando o ID legado.',
      'Treinamentos -> BS_Trainings, preservando o ID legado; owner_type=PLATFORM por ausência de empresa proprietária na base antiga.',
      'Módulos -> BS_TrainingModules, agrupados por treinamento e nome do módulo.',
      'Aulas -> BS_Lessons, preservando o ID legado e o conteúdo original.',
      'Perfis MASTER/ADMIN/TREINADOR/ALUNO não serão convertidos automaticamente em permissões corporativas.',
      'Progresso ficará pendente de adaptação: a base antiga identifica pessoa por e-mail, mas o novo modelo exige vínculo de matrícula e contexto de empresa/campanha.'
    ],
    alertas: [
      'Treinamentos antigos serão tratados como conteúdo da plataforma até que sua propriedade seja revisada.',
      'Nenhuma atribuição de treinamento ou vínculo empregatício será inventado para os usuários antigos.',
      'A migração efetiva exigirá cópia de segurança e uma rotina idempotente com conferência de contagens.'
    ],
    mensagem: 'Plano analisado. Nenhum dado foi alterado.'
  };
  console.log(JSON.stringify(resultado, null, 2));
  return resultado;
}


/**
 * Migração inicial do legado para as tabelas BS_*.
 *
 * Proteções:
 * - cria uma cópia integral da planilha antes de qualquer escrita;
 * - interrompe se a cópia falhar;
 * - não altera nem exclui abas legadas;
 * - preserva IDs de usuários, treinamentos e aulas;
 * - usa IDs determinísticos para módulos e versões;
 * - valida colisões e cabeçalhos antes de gravar;
 * - não inventa empresa, vínculo empregatício, campanha ou matrícula;
 * - mantém a aba Progresso original intacta para migração posterior.
 *
 * Executar manualmente no editor do Apps Script.
 */
function executarMigracaoInicialLegada() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    throw new Error('Outra execução está em andamento. Aguarde e tente novamente.');
  }

  try {
    const ss = obterPlanilha_();
    const props = PropertiesService.getScriptProperties();
    const migrationTimestamp = props.getProperty('BS_MIGRACAO_LEGADA_V1_TIMESTAMP') || new Date().toISOString();
    props.setProperty('BS_MIGRACAO_LEGADA_V1_TIMESTAMP', migrationTimestamp);
    const migrationDate = new Date(migrationTimestamp);
    const backupName = 'Baú de Saber - Backup pré-migração - ' +
      Utilities.formatDate(new Date(migrationDate.getTime()), Session.getScriptTimeZone(), 'yyyyMMdd-HHmmss');

    // A cópia precisa existir antes de qualquer escrita nas abas BS_*.
    const backup = DriveApp.getFileById(ss.getId()).makeCopy(backupName);
    if (!backup || !backup.getId()) {
      throw new Error('Não foi possível confirmar a cópia de segurança. Migração cancelada.');
    }

    const readRows = name => {
      const sh = ss.getSheetByName(name);
      if (!sh) throw new Error('Aba legada ausente: ' + name);
      return sh.getDataRange().getValues().slice(1)
        .filter(row => row.some(v => v !== '' && v !== null));
    };
    const legacyUsers = readRows('Usuários');
    const legacyTrainings = readRows('Treinamentos');
    const legacyLessons = readRows('Aulas');
    const legacyProgress = readRows('Progresso');

    const required = [
      'BS_Persons','BS_Accounts','BS_Trainings','BS_TrainingModules',
      'BS_Lessons','BS_TrainingVersions','BS_LessonVersions'
    ];
    required.forEach(name => {
      const sh = ss.getSheetByName(name);
      if (!sh) throw new Error('Aba corporativa ausente: ' + name);
      const expected = BS_CORPORATE_TABLES_[name];
      const actual = sh.getRange(1, 1, 1, expected.length).getValues()[0]
        .map(v => String(v).trim());
      if (!expected.every((v, i) => actual[i] === v)) {
        throw new Error('Cabeçalhos divergentes em ' + name + '. Nenhuma linha foi migrada.');
      }
    });

    const normalize = value => String(value || '').trim().toLowerCase();
    const status = active => active ? 'ACTIVE' : 'INACTIVE';
    const isoOrOriginal = value => value instanceof Date ? value : (value || '');
    const deterministicId = (prefix, value) => {
      const bytes = Utilities.computeDigest(
        Utilities.DigestAlgorithm.SHA_256, String(value), Utilities.Charset.UTF_8
      );
      const hex = bytes.map(b => ('0' + ((b + 256) % 256).toString(16)).slice(-2)).join('');
      return prefix + hex.slice(0, 24);
    };

    const accountsByEmail = new Map();
    const personRows = [];
    const accountRows = [];
    legacyUsers.forEach(u => {
      const id = String(u[0]).trim();
      const email = normalize(u[2]);
      if (!id || !email) throw new Error('Usuário sem ID ou e-mail. Migração cancelada.');
      const accountId = deterministicId('ACC_', email);
      accountsByEmail.set(email, accountId);
      personRows.push([
        id, String(u[1] || ''), status(valorAtivo_(u[4])),
        isoOrOriginal(u[5]) || new Date(migrationDate.getTime()), new Date(migrationDate.getTime()), id
      ]);
      accountRows.push([
        accountId, id, email, 'EMAIL_OTP', status(valorAtivo_(u[4])),
        isoOrOriginal(u[5]) || new Date(migrationDate.getTime()), new Date(migrationDate.getTime()), email
      ]);
    });

    const trainingRows = [];
    const trainingVersionRows = [];
    const authorWarnings = [];
    legacyTrainings.forEach(t => {
      const id = String(t[0]).trim();
      if (!id) throw new Error('Treinamento sem ID. Migração cancelada.');
      const creatorAccount = accountsByEmail.get(normalize(t[5])) || '';
      if (t[5] && !creatorAccount) authorWarnings.push(id);
      trainingRows.push([
        id, 'PLATFORM', '', String(t[1] || ''), String(t[2] || ''),
        String(t[3] || 'Geral'), status(valorAtivo_(t[4])),
        'PLATFORM_LIBRARY', creatorAccount, 1,
        isoOrOriginal(t[6]) || new Date(migrationDate.getTime()), new Date(migrationDate.getTime()), id
      ]);
      trainingVersionRows.push([
        deterministicId('TV1_', id), id, 1,
        String(t[1] || ''), String(t[2] || ''),
        status(valorAtivo_(t[4])), '', creatorAccount,
        isoOrOriginal(t[6]) || new Date(migrationDate.getTime())
      ]);
    });

    const trainingById = new Map(legacyTrainings.map(t => [String(t[0]), t]));
    const moduleIds = new Map();
    const moduleRows = [];
    const lessonRows = [];
    const lessonVersionRows = [];
    const moduleKeys = new Set();
    legacyLessons.forEach(a => {
      const lessonId = String(a[0]).trim();
      const trainingId = String(a[1]).trim();
      if (!lessonId || !trainingById.has(trainingId)) {
        throw new Error('Aula sem ID ou treinamento correspondente. Migração cancelada.');
      }
      const moduleName = String(a[6] || 'Conteúdo geral').trim() || 'Conteúdo geral';
      const moduleKey = trainingId + '::' + moduleName;
      const moduleId = deterministicId('MOD_', moduleKey);
      moduleIds.set(moduleKey, moduleId);

      if (!moduleKeys.has(moduleKey)) {
        moduleKeys.add(moduleKey);
        moduleRows.push([
          moduleId, trainingId, moduleName, '',
          Number(a[4] || 1), 'ACTIVE',
          new Date(migrationDate.getTime()), new Date(migrationDate.getTime()), moduleName
        ]);
      }

      const content = String(a[3] || '');
      // Preserva exatamente o texto JSON legado.
      lessonRows.push([
        lessonId, moduleId, String(a[2] || ''), content,
        Number(a[4] || 1), status(valorAtivo_(a[5])),
        Number(a[7] || 1), isoOrOriginal(a[8]) || new Date(migrationDate.getTime()),
        new Date(migrationDate.getTime()), lessonId
      ]);
      lessonVersionRows.push([
        deterministicId('LV1_', lessonId), lessonId,
        Number(a[7] || 1), content, '', isoOrOriginal(a[8]) || new Date(migrationDate.getTime())
      ]);
    });

    const plan = [
      ['BS_Persons', personRows],
      ['BS_Accounts', accountRows],
      ['BS_Trainings', trainingRows],
      ['BS_TrainingModules', moduleRows],
      ['BS_Lessons', lessonRows],
      ['BS_TrainingVersions', trainingVersionRows],
      ['BS_LessonVersions', lessonVersionRows]
    ];

    // Pré-validação completa. Registros idênticos já existentes são ignorados,
    // permitindo retomar com segurança uma execução interrompida.
    const pendentesPorAba = {};
    const normalizarCelula = value =>
      value instanceof Date ? value.getTime() : String(value === null ? '' : value);
    plan.forEach(([name, rows]) => {
      const sh = ss.getSheetByName(name);
      const existingRows = sh.getLastRow() > 1
        ? sh.getRange(2, 1, sh.getLastRow() - 1, rows.length).getValues()
        : [];
      const existingById = new Map();
      existingRows.forEach(row => {
        const id = String(row[0] || '');
        if (id) {
          if (existingById.has(id)) {
            throw new Error('ID duplicado já existente em ' + name + ': ' + id);
          }
          existingById.set(id, row);
        }
      });
      const incomingIds = rows.map(r => String(r[0]));
      if (new Set(incomingIds).size !== incomingIds.length) {
        throw new Error('IDs repetidos no lote de migração: ' + name);
      }
      const pendentes = [];
      rows.forEach(row => {
        const id = String(row[0]);
        const existing = existingById.get(id);
        if (!existing) {
          pendentes.push(row);
          return;
        }
        const iguais = row.length === existing.length &&
          row.every((value, i) =>
            normalizarCelula(value) === normalizarCelula(existing[i]));
        if (!iguais) {
          throw new Error(
            'Conflito: o ID ' + id + ' já existe com conteúdo diferente em ' +
            name + '. Nenhuma nova linha foi gravada.'
          );
        }
      });
      pendentesPorAba[name] = pendentes;
    });

    // Gravação em lote após validar todos os destinos. Em nova execução,
    // linhas já gravadas e idênticas serão reconhecidas e não serão duplicadas.
    const gravados = {};
    const jaExistentes = {};
    plan.forEach(([name]) => {
      const sh = ss.getSheetByName(name);
      const rows = pendentesPorAba[name];
      if (rows.length) {
        sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length)
          .setValues(rows);
      }
      gravados[name] = rows.length;
      jaExistentes[name] = plan.find(item => item[0] === name)[1].length - rows.length;
    });

    const resultado = {
      sucesso: true,
      backup: { nome: backupName, id: backup.getId(), url: backup.getUrl() },
      gravados: gravados,
      registrosIdenticosJaExistentes: jaExistentes,
      progressoLegadoPreservado: legacyProgress.length,
      progressoMigrado: 0,
      avisos: [
        'Os registros da aba Progresso foram preservados na origem; não há empresa, campanha ou matrícula para relacioná-los com segurança.',
        'Nenhum vínculo empregatício, empresa ou permissão corporativa foi criado.',
        authorWarnings.length
          ? authorWarnings.length + ' treinamento(s) têm criador sem conta correspondente; o campo de autor foi deixado vazio.'
          : 'Todos os criadores de treinamento puderam ser associados a contas existentes.'
      ],
      mensagem: 'Migração estrutural concluída. As abas legadas permanecem intactas.'
    };
    props.setProperty('BS_MIGRACAO_LEGADA_V1_BACKUP_ID', backup.getId());
    props.setProperty('BS_MIGRACAO_LEGADA_V1_CONCLUIDA_EM', new Date(migrationDate.getTime()).toISOString());
    console.log(JSON.stringify(resultado, null, 2));
    return resultado;
  } finally {
    lock.releaseLock();
  }
}


/**
 * Auditoria pós-migração, somente leitura.
 * Compara os destinos BS_* com as fontes legadas e verifica vínculos internos.
 */
function executarAuditoriaPosMigracao() {
  const ss = obterPlanilha_();
  const ler = name => {
    const sh = ss.getSheetByName(name);
    if (!sh) throw new Error('Aba ausente: ' + name);
    return sh.getDataRange().getValues();
  };
  const dados = name => ler(name).slice(1).filter(r => r.some(v => v !== '' && v !== null));
  const legacyUsers = dados('Usuários');
  const legacyTrainings = dados('Treinamentos');
  const legacyLessons = dados('Aulas');
  const legacyProgress = dados('Progresso');
  const targets = [
    'BS_Persons','BS_Accounts','BS_Trainings','BS_TrainingModules',
    'BS_Lessons','BS_TrainingVersions','BS_LessonVersions'
  ];
  const errors = [];
  const warnings = [];
  const counts = {};
  const targetRows = {};
  targets.forEach(name => {
    const rows = dados(name);
    counts[name] = rows.length;
    targetRows[name] = rows;
  });

  const mapBy = (rows, index) => new Map(rows.map(r => [String(r[index]), r]));
  const persons = mapBy(targetRows.BS_Persons, 0);
  const accounts = mapBy(targetRows.BS_Accounts, 2);
  const trainings = mapBy(targetRows.BS_Trainings, 0);
  const lessons = mapBy(targetRows.BS_Lessons, 0);
  const modules = mapBy(targetRows.BS_TrainingModules, 0);
  const trainingVersions = new Set(targetRows.BS_TrainingVersions.map(r => String(r[1]) + '::' + String(r[2])));
  const lessonVersions = new Set(targetRows.BS_LessonVersions.map(r => String(r[1]) + '::' + String(r[2])));

  legacyUsers.forEach(u => {
    const id=String(u[0]), email=String(u[2] || '').trim().toLowerCase();
    if (!persons.has(id)) errors.push('Pessoa não encontrada para ID legado ' + id);
    const acc=accounts.get(email);
    if (!acc || String(acc[1]) !== id) errors.push('Conta ausente ou pessoa divergente para usuário legado ' + id);
  });
  legacyTrainings.forEach(t => {
    const id=String(t[0]), row=trainings.get(id);
    if (!row) {
      errors.push('Treinamento não encontrado: ' + id);
      return;
    }
    if (String(row[1]) !== 'PLATFORM' || String(row[12]) !== id) {
      errors.push('Propriedade ou referência legada divergente no treinamento ' + id);
    }
    if (!trainingVersions.has(id + '::1')) errors.push('Versão inicial ausente no treinamento ' + id);
  });

  const trainingIds = new Set(legacyTrainings.map(t => String(t[0])));
  const moduleKeys = new Set();
  legacyLessons.forEach(a => {
    const lessonId=String(a[0]), trainingId=String(a[1]);
    const moduleName=String(a[6] || 'Conteúdo geral').trim() || 'Conteúdo geral';
    const moduleId='MOD_' + Utilities.computeDigest(
      Utilities.DigestAlgorithm.SHA_256, trainingId + '::' + moduleName, Utilities.Charset.UTF_8
    ).map(b => ('0' + ((b + 256) % 256).toString(16)).slice(-2)).join('').slice(0,24);
    const row=lessons.get(lessonId);
    if (!trainingIds.has(trainingId)) errors.push('Aula aponta para treinamento legado inexistente: ' + lessonId);
    if (!row) {
      errors.push('Aula não encontrada: ' + lessonId);
      return;
    }
    if (String(row[1]) !== moduleId || String(row[3]) !== String(a[3] || '') ||
        String(row[2]) !== String(a[2] || '')) {
      errors.push('Conteúdo, título ou módulo divergente na aula ' + lessonId);
    }
    if (!modules.has(moduleId)) errors.push('Módulo ausente para aula ' + lessonId);
    if (!lessonVersions.has(lessonId + '::' + String(a[7] || 1))) {
      errors.push('Versão inicial ausente para aula ' + lessonId);
    }
    moduleKeys.add(trainingId + '::' + moduleName);
  });

  const expected = {
    BS_Persons: legacyUsers.length,
    BS_Accounts: legacyUsers.length,
    BS_Trainings: legacyTrainings.length,
    BS_TrainingModules: moduleKeys.size,
    BS_Lessons: legacyLessons.length,
    BS_TrainingVersions: legacyTrainings.length,
    BS_LessonVersions: legacyLessons.length
  };
  Object.keys(expected).forEach(name => {
    if (counts[name] !== expected[name]) {
      errors.push(name + ': esperado ' + expected[name] + ', encontrado ' + counts[name]);
    }
  });
  const duplicateCheck = (name, rows) => {
    const ids=rows.map(r => String(r[0]));
    if (new Set(ids).size !== ids.length) errors.push('IDs duplicados em ' + name);
  };
  targets.forEach(name => duplicateCheck(name, targetRows[name]));

  const result = {
    sucesso: errors.length === 0,
    somenteLeitura: true,
    contagens: counts,
    fontesLegadas: {
      usuarios: legacyUsers.length,
      treinamentos: legacyTrainings.length,
      aulas: legacyLessons.length,
      progressoPreservado: legacyProgress.length
    },
    erros: errors,
    avisos: warnings,
    mensagem: errors.length === 0
      ? 'Auditoria aprovada: quantidades, IDs, conteúdo das aulas e referências estruturais conferidos.'
      : 'Auditoria encontrou divergências que precisam ser analisadas antes de avançar.'
  };
  console.log(JSON.stringify(result, null, 2));
  return result;
}


/**
 * Catálogo inicial de permissões corporativas.
 *
 * Cria apenas definições em BS_Permissions.
 * Não cria empresas, papéis, concessões ou acessos.
 * É idempotente: chaves existentes com a mesma definição são preservadas;
 * divergências são reportadas e interrompem a operação antes de gravar.
 */
function prepararCatalogoPermissoesCorporativas() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Outra execução está em andamento.');
  try {
    const ss = obterPlanilha_();
    const sh = ss.getSheetByName('BS_Permissions');
    if (!sh) throw new Error('A aba BS_Permissions não existe. Prepare a estrutura corporativa primeiro.');
    const headers = BS_CORPORATE_TABLES_['BS_Permissions'];
    const actual = sh.getRange(1, 1, 1, headers.length).getValues()[0].map(v => String(v).trim());
    if (!headers.every((v, i) => actual[i] === v)) {
      throw new Error('Cabeçalhos de BS_Permissions divergentes. Nenhum dado foi alterado.');
    }

    const definitions = [
      ['company.view','Visualizar empresas','Consultar dados cadastrais das empresas.','companies'],
      ['company.manage','Gerenciar empresas','Criar e editar dados cadastrais das empresas.','companies'],
      ['group.manage','Gerenciar grupos corporativos','Criar e administrar grupos e vínculos entre empresas.','companies'],
      ['people.view','Visualizar pessoas','Consultar cadastros de pessoas autorizadas.','people'],
      ['people.manage','Gerenciar pessoas','Criar e editar cadastros centrais de pessoas e contas.','people'],
      ['membership.manage','Gerenciar vínculos com empresas','Criar, editar, suspender e encerrar vínculos de pessoas com empresas.','people'],
      ['organization.view','Visualizar estrutura organizacional','Consultar unidades, departamentos, filiais e equipes.','organization'],
      ['organization.manage','Gerenciar estrutura organizacional','Criar e administrar unidades e hierarquias organizacionais.','organization'],
      ['teams.manage','Gerenciar equipes','Criar equipes e administrar seus integrantes.','organization'],
      ['roles.view','Visualizar funções e permissões','Consultar funções, permissões e atribuições.','access'],
      ['roles.manage','Gerenciar funções e permissões','Criar funções e configurar permissões e escopos.','access'],
      ['roles.assign','Atribuir funções','Conceder e revogar funções dentro dos próprios limites autorizados.','access'],
      ['training.view','Visualizar treinamentos','Consultar treinamentos disponíveis e seus detalhes.','training'],
      ['training.create','Criar treinamentos','Criar treinamentos de propriedade da empresa.','training'],
      ['training.edit','Editar treinamentos','Editar treinamentos dentro dos escopos autorizados.','training'],
      ['training.publish','Publicar treinamentos','Publicar novas versões de treinamentos.','training'],
      ['training.archive','Arquivar treinamentos','Arquivar treinamentos da empresa.','training'],
      ['training.share','Compartilhar treinamentos','Conceder acesso da empresa a treinamentos compartilhados pela plataforma.','training'],
      ['training.author.manage','Gerenciar autores','Definir autores e colaboradores de treinamentos.','training'],
      ['program.view','Visualizar programas de aprendizagem','Consultar programas e trilhas de aprendizagem.','learning'],
      ['program.manage','Gerenciar programas de aprendizagem','Criar, editar e arquivar programas e trilhas.','learning'],
      ['campaign.view','Visualizar campanhas de treinamento','Consultar campanhas, prazos e públicos-alvo.','distribution'],
      ['campaign.manage','Gerenciar campanhas de treinamento','Criar e administrar campanhas de distribuição.','distribution'],
      ['campaign.assign','Distribuir treinamentos','Atribuir treinamentos a pessoas e públicos autorizados.','distribution'],
      ['enrollment.view','Visualizar matrículas','Consultar matrículas e situação de aprendizagem.','distribution'],
      ['enrollment.manage','Gerenciar matrículas','Criar, atualizar e cancelar matrículas autorizadas.','distribution'],
      ['progress.self.view','Visualizar próprio progresso','Consultar o próprio histórico e progresso de aprendizagem.','learning'],
      ['progress.scope.view','Visualizar progresso do escopo','Consultar progresso das pessoas dentro dos escopos autorizados.','analytics'],
      ['reports.view','Visualizar relatórios','Consultar indicadores e relatórios de aprendizagem.','analytics'],
      ['reports.export','Exportar relatórios','Exportar dados e relatórios dentro dos escopos autorizados.','analytics'],
      ['notifications.manage','Gerenciar notificações','Configurar e administrar notificações corporativas.','communication'],
      ['settings.view','Visualizar configurações','Consultar configurações da empresa.','settings'],
      ['settings.manage','Gerenciar configurações','Alterar configurações da empresa.','settings'],
      ['audit.view','Consultar trilha de auditoria','Consultar registros de auditoria dentro do escopo autorizado.','security']
    ];

    const existingRows = sh.getLastRow() > 1
      ? sh.getRange(2, 1, sh.getLastRow() - 1, headers.length).getValues()
      : [];
    const byKey = new Map();
    const byId = new Map();
    existingRows.forEach(row => {
      const key = String(row[1] || '').trim();
      const id = String(row[0] || '').trim();
      if (key) {
        if (byKey.has(key)) throw new Error('Chave de permissão duplicada existente: ' + key);
        byKey.set(key, row);
      }
      if (id) {
        if (byId.has(id)) throw new Error('ID de permissão duplicado existente: ' + id);
        byId.set(id, row);
      }
    });

    const digestId = key => {
      const hex = Utilities.computeDigest(
        Utilities.DigestAlgorithm.SHA_256, key, Utilities.Charset.UTF_8
      ).map(b => ('0' + ((b + 256) % 256).toString(16)).slice(-2)).join('');
      return 'PERM_' + hex.slice(0, 24);
    };
    const now = new Date();
    const pending = [];
    const unchanged = [];
    definitions.forEach(def => {
      const [key, name, description, module] = def;
      const id = digestId(key);
      const existing = byKey.get(key);
      if (existing) {
        const same = String(existing[0]) === id &&
          String(existing[2]) === name &&
          String(existing[3]) === description &&
          String(existing[4]) === module;
        if (!same) throw new Error('Definição existente diverge do catálogo esperado: ' + key);
        unchanged.push(key);
        return;
      }
      if (byId.has(id)) throw new Error('Colisão de ID para permissão: ' + key);
      pending.push([id, key, name, description, module, now]);
    });

    if (pending.length) {
      sh.getRange(sh.getLastRow() + 1, 1, pending.length, headers.length).setValues(pending);
    }
    const result = {
      sucesso: true,
      somenteCatalogo: true,
      totalDefinicoes: definitions.length,
      novasPermissoes: pending.length,
      jaExistentesSemAlteracao: unchanged.length,
      papeisCriados: 0,
      atribuicoesCriadas: 0,
      empresasCriadas: 0,
      mensagem: 'Catálogo de permissões preparado. Nenhuma permissão foi concedida a usuários.'
    };
    console.log(JSON.stringify(result, null, 2));
    return result;
  } finally {
    lock.releaseLock();
  }
}


/**
 * MOTOR DE AUTORIZAÇÃO CORPORATIVA — núcleo interno V1.
 *
 * Esta função é privada (sufixo _) e NÃO deve ser chamada diretamente pelo
 * navegador. accountId, membershipId e contexto devem ser obtidos/validados
 * no servidor a partir da sessão e do recurso consultado; nunca confiar em
 * escopos enviados livremente pelo cliente.
 *
 * Escopos:
 * COMPANY: empresa inteira;
 * UNIT: unidade exata ou descendentes quando inheritance=true;
 * TEAM: equipe exata;
 * RESOURCE: recurso exato;
 * SELF: somente dados da própria pessoa.
 *
 * A ausência de qualquer vínculo válido resulta em negação.
 */
function avaliarPermissaoCorporativa_(accountId, membershipId, permissionKey, context, data) {
  const deny = reason => ({ permitido: false, motivo: reason });
  if (!accountId || !membershipId || !permissionKey || !context) {
    return deny('CONTEXTO_INCOMPLETO');
  }

  const tables = data || bsCarregarDadosAutorizacao_();
  const rowById = (rows, id) => (rows || []).find(r => String(r[0]) === String(id));
  const account = rowById(tables.BS_Accounts, accountId);
  const membership = rowById(tables.BS_CompanyMemberships, membershipId);
  if (!account || String(account[4]).toUpperCase() !== 'ACTIVE') return deny('CONTA_INATIVA_OU_AUSENTE');
  if (!membership || String(membership[4]).toUpperCase() !== 'ACTIVE') return deny('VINCULO_INATIVO_OU_AUSENTE');
  if (String(account[1]) !== String(membership[2])) return deny('CONTA_E_VINCULO_DIVERGENTES');

  const now = new Date();
  const withinDates = (start, end) => {
    const s = start instanceof Date ? start : (start ? new Date(start) : null);
    const e = end instanceof Date ? end : (end ? new Date(end) : null);
    if (s && (!Number.isFinite(s.getTime()) || s.getTime() > now.getTime())) return false;
    if (e && (!Number.isFinite(e.getTime()) || e.getTime() < now.getTime())) return false;
    return true;
  };
  if (!withinDates(membership[5], membership[6])) return deny('VINCULO_FORA_DA_VIGENCIA');
  const companyId = String(membership[1] || '');
  if (!companyId || String(context.companyId || '') !== companyId) return deny('EMPRESA_FORA_DO_VINCULO');

  const permission = (tables.BS_Permissions || []).find(r =>
    String(r[1]) === String(permissionKey)
  );
  if (!permission) return deny('PERMISSAO_NAO_CADASTRADA');

  const units = tables.BS_OrganizationalUnits || [];
  const teams = tables.BS_Teams || [];
  const isActive = value => String(value || '').toUpperCase() === 'ACTIVE';
  const unitBelongsToCompany = id => units.some(u =>
    String(u[0]) === String(id) && String(u[1]) === companyId && isActive(u[5])
  );
  const teamBelongsToCompany = id => teams.some(t =>
    String(t[0]) === String(id) && String(t[1]) === companyId && isActive(t[4])
  );
  if (context.unitId && !unitBelongsToCompany(context.unitId)) return deny('UNIDADE_INVALIDA');
  if (context.teamId && !teamBelongsToCompany(context.teamId)) return deny('EQUIPE_INVALIDA');

  const assignments = (tables.BS_UserRoleAssignments || []).filter(a =>
    String(a[1]) === String(membershipId) &&
    String(a[5]).toUpperCase() === 'ACTIVE' &&
    withinDates(a[3], a[4])
  );
  const roles = tables.BS_Roles || [];
  const grants = tables.BS_RolePermissions || [];
  const actorPersonId = String(membership[2] || '');

  const unitIsWithin = (scopeUnitId, targetUnitId) => {
    let current = String(targetUnitId || '');
    const visited = new Set();
    while (current && !visited.has(current)) {
      if (current === String(scopeUnitId)) return true;
      visited.add(current);
      const unit = units.find(u =>
        String(u[0]) === current && String(u[1]) === companyId && isActive(u[5])
      );
      if (!unit) return false;
      current = String(unit[2] || '');
    }
    return false;
  };

  for (const assignment of assignments) {
    const role = rowById(roles, assignment[2]);
    if (!role || !isActive(role[5]) || String(role[1]) !== companyId) continue;
    const roleGrants = grants.filter(g =>
      String(g[1]) === String(role[0]) && String(g[2]) === String(permission[0])
    );
    for (const grant of roleGrants) {
      const scopeType = String(grant[3] || '').toUpperCase();
      const scopeId = String(grant[4] || '');
      const inheritance = grant[5] === true || String(grant[5]).toUpperCase() === 'TRUE';
      let matches = false;

      if (scopeType === 'COMPANY') {
        matches = scopeId === companyId && String(context.companyId) === companyId;
      } else if (scopeType === 'UNIT') {
        matches = Boolean(scopeId && context.unitId) &&
          unitBelongsToCompany(scopeId) &&
          (scopeId === String(context.unitId) ||
            (inheritance && unitIsWithin(scopeId, context.unitId)));
      } else if (scopeType === 'TEAM') {
        matches = Boolean(scopeId && context.teamId) &&
          scopeId === String(context.teamId) && teamBelongsToCompany(scopeId);
      } else if (scopeType === 'RESOURCE') {
        matches = Boolean(scopeId && context.resourceId) &&
          scopeId === String(context.resourceId) &&
          String(context.resourceCompanyId || '') === companyId;
      } else if (scopeType === 'SELF') {
        matches = String(context.personId || '') === actorPersonId &&
          (!scopeId || scopeId === actorPersonId);
      }

      if (matches) return {
        permitido: true,
        motivo: 'PERMISSAO_CONCEDIDA',
        roleId: String(role[0]),
        scopeType: scopeType,
        scopeId: scopeId
      };
    }
  }
  return deny('NENHUMA_CONCESSAO_COMPATIVEL');
}

/** Carrega somente as tabelas necessárias ao motor; função interna. */
function bsCarregarDadosAutorizacao_() {
  const ss = obterPlanilha_();
  const names = [
    'BS_Accounts','BS_CompanyMemberships','BS_Roles',
    'BS_UserRoleAssignments','BS_RolePermissions','BS_Permissions',
    'BS_OrganizationalUnits','BS_Teams'
  ];
  const result = {};
  names.forEach(name => {
    const sh = ss.getSheetByName(name);
    if (!sh) throw new Error('Tabela de autorização ausente: ' + name);
    result[name] = sh.getLastRow() > 1
      ? sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues()
      : [];
  });
  return result;
}

/**
 * Testes automatizados do núcleo de autorização, sem gravar na planilha.
 * Executar manualmente no editor do Apps Script após sincronizar.
 */
function executarTestesMotorPermissoesCorporativas() {
  const data = {
    BS_Accounts: [['ACC1','P1','pessoa@exemplo.com','EMAIL_OTP','ACTIVE']],
    BS_CompanyMemberships: [['MEM1','EMP1','P1','','ACTIVE','','']],
    BS_Roles: [['ROLE1','EMP1','Gestor','','false','ACTIVE']],
    BS_UserRoleAssignments: [['ASG1','MEM1','ROLE1','','','ACTIVE','ACC1',new Date()]],
    BS_RolePermissions: [
      ['GR1','ROLE1','PERM1','COMPANY','EMP1',false,new Date()],
      ['GR2','ROLE1','PERM2','UNIT','U1',true,new Date()],
      ['GR3','ROLE1','PERM3','SELF','',false,new Date()]
    ],
    BS_Permissions: [
      ['PERM1','company.view'],['PERM2','people.view'],['PERM3','progress.self.view']
    ],
    BS_OrganizationalUnits: [
      ['U1','EMP1','','Matriz','BRANCH','ACTIVE'],
      ['U2','EMP1','U1','RH','DEPARTMENT','ACTIVE']
    ],
    BS_Teams: [['T1','EMP1','Equipe A','','ACTIVE']]
  };
  const tests = [
    ['empresa concedida', 'company.view', {companyId:'EMP1'}, true],
    ['herança de unidade', 'people.view', {companyId:'EMP1',unitId:'U2'}, true],
    ['sem herança para outra empresa', 'people.view', {companyId:'EMP2',unitId:'U2'}, false],
    ['acesso próprio', 'progress.self.view', {companyId:'EMP1',personId:'P1'}, true],
    ['não acessa outra pessoa', 'progress.self.view', {companyId:'EMP1',personId:'P2'}, false],
    ['permissão inexistente', 'settings.manage', {companyId:'EMP1'}, false]
  ];
  const results = tests.map(test => {
    const actual = avaliarPermissaoCorporativa_('ACC1','MEM1',test[1],test[2],data).permitido;
    return { teste:test[0], esperado:test[3], obtido:actual, aprovado:actual === test[3] };
  });
  const result = {
    sucesso: results.every(r => r.aprovado),
    somenteMemoria: true,
    totalTestes: results.length,
    aprovados: results.filter(r => r.aprovado).length,
    reprovados: results.filter(r => !r.aprovado).length,
    resultados: results,
    mensagem: results.every(r => r.aprovado)
      ? 'Motor básico de permissões aprovado nos testes; nenhuma planilha foi alterada.'
      : 'Há falhas nos testes do motor de permissões.'
  };
  console.log(JSON.stringify(result, null, 2));
  return result;
}

/**
 * Testes negativos e de escopo do motor corporativo.
 * Usa fixtures em memória com o formato exato das 8 tabelas.
 * Não lê nem grava dados reais da planilha.
 */
function executarTestesSegurancaMotorPermissoesCorporativas() {
  const base = {
    BS_Accounts: [['ACC1','P1','pessoa@exemplo.com','EMAIL_OTP','ACTIVE',new Date(),new Date(),'']],
    BS_CompanyMemberships: [['MEM1','EMP1','P1','','ACTIVE','','',new Date(),new Date(),'']],
    BS_Roles: [['ROLE1','EMP1','Gestor','',false,'ACTIVE',new Date(),new Date()]],
    BS_UserRoleAssignments: [['ASG1','MEM1','ROLE1','','','ACTIVE','ACC1',new Date()]],
    BS_RolePermissions: [
      ['GR1','ROLE1','PERM1','COMPANY','EMP1',false,new Date()],
      ['GR2','ROLE1','PERM2','UNIT','U1',true,new Date()],
      ['GR3','ROLE1','PERM3','SELF','',false,new Date()],
      ['GR4','ROLE1','PERM4','TEAM','T1',false,new Date()],
      ['GR5','ROLE1','PERM5','RESOURCE','DOC1',false,new Date()]
    ],
    BS_Permissions: [
      ['PERM1','company.view'],['PERM2','people.view'],
      ['PERM3','progress.self.view'],['PERM4','team.view'],
      ['PERM5','document.view']
    ],
    BS_OrganizationalUnits: [
      ['U1','EMP1','','Matriz','BRANCH','ACTIVE'],
      ['U2','EMP1','U1','RH','DEPARTMENT','ACTIVE'],
      ['UX','EMP2','','Unidade externa','BRANCH','ACTIVE']
    ],
    BS_Teams: [
      ['T1','EMP1','Equipe A','','ACTIVE',new Date(),new Date()],
      ['TX','EMP2','Equipe externa','','ACTIVE',new Date(),new Date()]
    ]
  };
  const clone = () => JSON.parse(JSON.stringify(base));
  const cases = [];
  const add = (name, permission, context, mutate, expected) => {
    const data = clone();
    if (mutate) mutate(data);
    const actual = avaliarPermissaoCorporativa_('ACC1','MEM1',permission,context,data).permitido;
    cases.push({teste:name,esperado:expected,obtido:actual,aprovado:actual===expected});
  };

  add('atribuição TEAM no escopo correto','team.view',{companyId:'EMP1',teamId:'T1'},null,true);
  add('equipe de outra empresa bloqueada','team.view',{companyId:'EMP1',teamId:'TX'},null,false);
  add('unidade de outra empresa bloqueada','people.view',{companyId:'EMP1',unitId:'UX'},null,false);
  add('recurso vinculado à empresa correta','document.view',{companyId:'EMP1',resourceId:'DOC1',resourceCompanyId:'EMP1'},null,true);
  add('recurso de outra empresa bloqueado','document.view',{companyId:'EMP1',resourceId:'DOC1',resourceCompanyId:'EMP2'},null,false);
  add('conta inativa bloqueada','company.view',{companyId:'EMP1'},d=>{d.BS_Accounts[0][4]='INACTIVE';},false);
  add('vínculo inativo bloqueado','company.view',{companyId:'EMP1'},d=>{d.BS_CompanyMemberships[0][4]='INACTIVE';},false);
  add('atribuição expirada bloqueada','company.view',{companyId:'EMP1'},d=>{d.BS_UserRoleAssignments[0][4]=new Date(Date.now()-86400000).toISOString();},false);
  add('atribuição futura bloqueada','company.view',{companyId:'EMP1'},d=>{d.BS_UserRoleAssignments[0][3]=new Date(Date.now()+86400000).toISOString();},false);
  add('papel inativo bloqueado','company.view',{companyId:'EMP1'},d=>{d.BS_Roles[0][5]='INACTIVE';},false);
  add('vínculo vencido bloqueado','company.view',{companyId:'EMP1'},d=>{d.BS_CompanyMemberships[0][6]=new Date(Date.now()-86400000).toISOString();},false);

  const result = {
    sucesso: cases.every(c=>c.aprovado),
    somenteMemoria: true,
    totalTestes: cases.length,
    aprovados: cases.filter(c=>c.aprovado).length,
    reprovados: cases.filter(c=>!c.aprovado).length,
    resultados: cases,
    mensagem: cases.every(c=>c.aprovado)
      ? 'Testes adicionais de escopo, vigência e bloqueio aprovados; nenhuma planilha foi alterada.'
      : 'Há falhas nos testes adicionais de segurança.'
  };
  console.log(JSON.stringify(result,null,2));
  return result;
}

/**
 * Auditoria somente leitura do catálogo e das relações de autorização.
 * Não cria nem altera funções, atribuições ou permissões.
 */
function executarAuditoriaIntegridadePermissoesCorporativas() {
  const ss = obterPlanilha_();
  const names = [
    'BS_Permissions','BS_Roles','BS_RolePermissions',
    'BS_UserRoleAssignments','BS_CompanyMemberships',
    'BS_Accounts','BS_OrganizationalUnits','BS_Teams'
  ];
  const rows = {};
  const errors = [];
  const warnings = [];
  names.forEach(name => {
    const sh = ss.getSheetByName(name);
    if (!sh) {
      errors.push('Tabela ausente: ' + name);
      rows[name] = [];
      return;
    }
    const headers = BS_CORPORATE_TABLES_[name];
    const actual = sh.getRange(1,1,1,headers.length).getValues()[0].map(v=>String(v).trim());
    if (!headers.every((h,i)=>actual[i]===h)) errors.push('Cabeçalhos divergentes: ' + name);
    rows[name] = sh.getLastRow()>1
      ? sh.getRange(2,1,sh.getLastRow()-1,headers.length).getValues()
      : [];
  });

  const duplicateValues = (table,index,label) => {
    const values = rows[table].map(r=>String(r[index]||'').trim()).filter(Boolean);
    const duplicates = values.length-new Set(values).size;
    if (duplicates) errors.push(label + ': ' + duplicates + ' duplicidade(s).');
  };
  duplicateValues('BS_Permissions',0,'IDs de permissões duplicados');
  duplicateValues('BS_Permissions',1,'Chaves de permissões duplicadas');
  duplicateValues('BS_Roles',0,'IDs de funções duplicados');
  duplicateValues('BS_RolePermissions',0,'IDs de concessões duplicados');
  duplicateValues('BS_UserRoleAssignments',0,'IDs de atribuições duplicados');

  const permissionIds = new Set(rows.BS_Permissions.map(r=>String(r[0])));
  const roleById = new Map(rows.BS_Roles.map(r=>[String(r[0]),r]));
  const membershipById = new Map(rows.BS_CompanyMemberships.map(r=>[String(r[0]),r]));
  const accountById = new Map(rows.BS_Accounts.map(r=>[String(r[0]),r]));
  const unitById = new Map(rows.BS_OrganizationalUnits.map(r=>[String(r[0]),r]));
  const teamById = new Map(rows.BS_Teams.map(r=>[String(r[0]),r]));

  rows.BS_RolePermissions.forEach(g=>{
    const role=roleById.get(String(g[1]));
    if(!role) errors.push('Concessão aponta para função inexistente: '+String(g[0]));
    if(!permissionIds.has(String(g[2]))) errors.push('Concessão aponta para permissão inexistente: '+String(g[0]));
    if(!role) return;
    const companyId=String(role[1]||'');
    const scope=String(g[3]||'').toUpperCase();
    const scopeId=String(g[4]||'');
    if(scope==='COMPANY' && scopeId!==companyId) errors.push('Escopo COMPANY incompatível com a função: '+String(g[0]));
    if(scope==='UNIT') {
      const unit=unitById.get(scopeId);
      if(!unit || String(unit[1])!==companyId) errors.push('Escopo UNIT ausente ou de outra empresa: '+String(g[0]));
    }
    if(scope==='TEAM') {
      const team=teamById.get(scopeId);
      if(!team || String(team[1])!==companyId) errors.push('Escopo TEAM ausente ou de outra empresa: '+String(g[0]));
    }
    if(!['COMPANY','UNIT','TEAM','RESOURCE','SELF'].includes(scope)) errors.push('Tipo de escopo inválido na concessão: '+String(g[0]));
    if(['COMPANY','UNIT','TEAM','RESOURCE'].includes(scope) && !scopeId) errors.push('Escopo sem identificador: '+String(g[0]));
  });

  rows.BS_UserRoleAssignments.forEach(a=>{
    const membership=membershipById.get(String(a[1]));
    const role=roleById.get(String(a[2]));
    if(!membership) errors.push('Atribuição aponta para vínculo inexistente: '+String(a[0]));
    if(!role) errors.push('Atribuição aponta para função inexistente: '+String(a[0]));
    if(membership && role && String(membership[1])!==String(role[1])) {
      errors.push('Atribuição cruza empresas: '+String(a[0]));
    }
    if(a[6] && !accountById.has(String(a[6]))) {
      warnings.push('Concedente não localizado na base de contas: '+String(a[0]));
    }
  });

  const expectedKeys = [
    'company.view','company.manage','group.manage','people.view','people.manage',
    'membership.manage','organization.view','organization.manage','teams.manage',
    'roles.view','roles.manage','roles.assign','training.view','training.create',
    'training.edit','training.publish','training.archive','training.share',
    'training.author.manage','program.view','program.manage','campaign.view',
    'campaign.manage','campaign.assign','enrollment.view','enrollment.manage',
    'progress.self.view','progress.scope.view','reports.view','reports.export',
    'notifications.manage','settings.view','settings.manage','audit.view'
  ];
  const actualKeys=new Set(rows.BS_Permissions.map(r=>String(r[1])));
  const missingKeys=expectedKeys.filter(k=>!actualKeys.has(k));
  if(missingKeys.length) errors.push('Permissões do catálogo ausentes: '+missingKeys.join(', '));

  const result={
    sucesso:errors.length===0,
    somenteLeitura:true,
    contagens:Object.fromEntries(names.map(n=>[n,rows[n].length])),
    catalogo:{esperadas:expectedKeys.length,encontradas:actualKeys.size,ausentes:missingKeys},
    erros:errors,
    avisos:warnings,
    mensagem:errors.length===0
      ? 'Integridade do catálogo e das relações aprovada; nenhuma planilha foi alterada.'
      : 'Foram encontradas inconsistências que precisam ser corrigidas.'
  };
  console.log(JSON.stringify(result,null,2));
  return result;
}



/**
 * Bootstrap único do primeiro administrador da plataforma.
 *
 * Concede acesso somente à conta previamente definida e já existente
 * no cadastro corporativo. Não recebe e-mail, ID ou papel do navegador.
 * Pode ser executado pelo editor; após o primeiro registro, não cria
 * outro administrador. Não concede acesso a nenhuma empresa.
 */
function executarCadastroAdministradorInicialBaudeSaber() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    throw new Error('Outra operação está em andamento. Tente novamente.');
  }

  try {
    const ss = obterPlanilha_();
    const nomeAba = 'BS_PlatformAdministrators';
    const cabecalhos = BS_CORPORATE_TABLES_[nomeAba];
    let aba = ss.getSheetByName(nomeAba);

    if (!aba) {
      aba = ss.insertSheet(nomeAba);
      aba.getRange(1, 1, 1, cabecalhos.length).setValues([cabecalhos]);
      aba.setFrozenRows(1);
      aba.getRange(1, 1, 1, cabecalhos.length).setFontWeight('bold');
    } else {
      const atuais = aba.getRange(1, 1, 1, cabecalhos.length)
        .getValues()[0].map(v => String(v).trim());
      if (!cabecalhos.every((h, i) => atuais[i] === h)) {
        throw new Error('Cabeçalhos divergentes em ' + nomeAba + '. Nenhuma concessão foi feita.');
      }
    }

    const emailInicial = 'lucasmjesus.93@gmail.com';
    const contas = ss.getSheetByName('BS_Accounts');
    if (!contas) throw new Error('Tabela BS_Accounts ausente.');

    const dadosContas = contas.getDataRange().getValues();
    const correspondencias = dadosContas.slice(1).filter(r =>
      String(r[2] || '').trim().toLowerCase() === emailInicial
    );

    if (correspondencias.length !== 1) {
      throw new Error('A conta informada não foi encontrada de forma única em BS_Accounts. Nenhuma concessão foi feita.');
    }

    const conta = correspondencias[0];
    if (String(conta[4] || '').trim().toUpperCase() !== 'ACTIVE') {
      throw new Error('A conta está inativa. Nenhuma concessão foi feita.');
    }

    const existentes = aba.getDataRange().getValues().slice(1)
      .filter(r => r[0] || r[1]);

    if (existentes.length) {
      const jaCadastrado = existentes.some(r =>
        String(r[1]) === String(conta[0]) &&
        String(r[2]).toUpperCase() === 'ACTIVE'
      );
      if (jaCadastrado) {
        return {
          sucesso: true,
          idempotente: true,
          administradorAtivo: true,
          mensagem: 'A conta indicada já é administradora ativa. Nenhuma alteração foi necessária.'
        };
      }
      throw new Error('O cadastro inicial já foi utilizado. Nenhum outro administrador foi criado.');
    }

    const agora = new Date();
    aba.appendRow([
      'PADM-' + Utilities.getUuid(),
      String(conta[0]),
      'ACTIVE',
      agora,
      '',
      '',
      agora,
      'Primeiro administrador da plataforma, autorizado pelo responsável do projeto.'
    ]);

    return {
      sucesso: true,
      idempotente: false,
      administradorAtivo: true,
      contaVinculada: true,
      empresasCriadas: 0,
      funcoesCorporativasConcedidas: 0,
      mensagem: 'Primeiro administrador da plataforma cadastrado. Nenhuma empresa ou permissão corporativa foi criada.'
    };
  } finally {
    lock.releaseLock();
  }
}


/**
 * Auditoria somente leitura do cadastro de administradores da plataforma.
 */
function executarAuditoriaAdministradoresPlataforma() {
  const ss = obterPlanilha_();
  const aba = ss.getSheetByName('BS_PlatformAdministrators');
  const erros = [];
  const avisos = [];

  if (!aba) {
    erros.push('Tabela BS_PlatformAdministrators ausente.');
  } else {
    const headers = BS_CORPORATE_TABLES_.BS_PlatformAdministrators;
    const atuais = aba.getRange(1, 1, 1, headers.length).getValues()[0].map(v => String(v).trim());
    if (!headers.every((h, i) => atuais[i] === h)) erros.push('Cabeçalhos divergentes em BS_PlatformAdministrators.');

    const admins = aba.getLastRow() > 1
      ? aba.getRange(2, 1, aba.getLastRow() - 1, headers.length).getValues()
        .filter(r => r[0] || r[1])
      : [];
    const contas = ss.getSheetByName('BS_Accounts');
    const accountRows = contas && contas.getLastRow() > 1
      ? contas.getRange(2, 1, contas.getLastRow() - 1, BS_CORPORATE_TABLES_.BS_Accounts.length).getValues()
      : [];
    const accountById = new Map(accountRows.map(r => [String(r[0]), r]));
    const active = admins.filter(r => String(r[2]).toUpperCase() === 'ACTIVE');

    admins.forEach(r => {
      if (!accountById.has(String(r[1]))) erros.push('Administrador aponta para conta inexistente: ' + String(r[0]));
      else if (String(accountById.get(String(r[1]))[4]).toUpperCase() !== 'ACTIVE') {
        erros.push('Administrador vinculado a conta inativa: ' + String(r[0]));
      }
    });
    if (active.length === 0) avisos.push('Ainda não há administrador ativo da plataforma.');
    if (active.length > 1) avisos.push('Há mais de um administrador ativo da plataforma.');
  }

  const resultado = {
    sucesso: erros.length === 0,
    somenteLeitura: true,
    administradoresAtivos: aba && aba.getLastRow() > 1
      ? aba.getRange(2, 1, aba.getLastRow() - 1, BS_CORPORATE_TABLES_.BS_PlatformAdministrators.length)
        .getValues().filter(r => String(r[2]).toUpperCase() === 'ACTIVE').length
      : 0,
    erros: erros,
    avisos: avisos,
    mensagem: erros.length ? 'A auditoria encontrou inconsistências.' : 'Cadastro de administradores íntegro; nenhuma planilha foi alterada.'
  };
  console.log(JSON.stringify(resultado, null, 2));
  return resultado;
}
