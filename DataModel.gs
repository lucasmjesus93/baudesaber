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
