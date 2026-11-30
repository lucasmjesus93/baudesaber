# Baú de Saber — plano de transição para o modelo corporativo

## Princípios obrigatórios

- Evoluir o projeto existente; não criar outro projeto, outra implantação ou outra planilha.
- Manter Google Sheets como armazenamento nesta fase.
- Preservar as abas legadas `Usuários`, `Treinamentos`, `Aulas` e `Progresso` durante toda a transição.
- Não apagar nem sobrescrever IDs legados.
- Fazer cópia de segurança antes de qualquer migração de registros.
- Executar migração em etapas idempotentes: repetir uma etapa não pode duplicar registros.
- Não publicar a nova experiência até concluir testes de autenticação, isolamento entre empresas e permissões.

## Mapeamento legado → corporativo

| Origem | Destino | Regra proposta |
|---|---|---|
| Usuários.ID | Persons.legacy_user_id | Preservar como referência de origem; gerar novo ID corporativo |
| Usuários.Nome | Persons.full_name | Copiar sem alterar o cadastro legado |
| Usuários.Email | Accounts.email / Accounts.legacy_email | Normalizar para minúsculas; validar duplicidade antes de migrar |
| Usuários.ID + Email | Accounts.person_id | Uma conta por e-mail; não criar segunda conta para a mesma pessoa |
| Usuários | CompanyMemberships | Não criar vínculo empresarial sem identificar a empresa e confirmar a relação |
| Treinamentos.ID | Trainings.legacy_training_id | Preservar referência ao treinamento legado |
| Treinamentos.Título/Descrição/Categoria | Trainings | Copiar conteúdo e metadados |
| Treinamentos.Ativo | Trainings.status | Converter para estado corporativo equivalente |
| Treinamentos.Criado por | Trainings | Resolver para account_id; manter texto original para auditoria se não houver correspondência |
| Aulas.ID | Lessons.legacy_lesson_id | Preservar referência à aula legada |
| Aulas.Treinamento ID | Trainings | Resolver pelo legacy_training_id |
| Aulas.Módulo | TrainingModules | Criar um módulo por combinação de treinamento + nome do módulo |
| Aulas.Conteúdo | Lessons.content_json | Preservar JSON original; conteúdo textual deve ser encapsulado sem perda |
| Aulas.Ordem/Ativo | Lessons.position/status | Converter mantendo ordenação e estado |
| Progresso.ID | LessonProgress.legacy_progress_id | Preservar referência ao registro legado |
| Progresso.Email do aluno | Accounts / CompanyMemberships | Resolver a conta e o vínculo; não inferir empresa |
| Progresso.Treinamento ID/Aula ID | Enrollments / Lessons | Resolver pelas referências legadas |
| Progresso.Status/Data | LessonProgress | Preservar estado e data; não atribuir versão retroativa sem evidência |

## Pontos que exigem decisão ou validação antes da migração

1. Qual empresa será a primeira empresa cliente cadastrada no novo modelo.
2. Se os treinamentos atuais são da plataforma ou pertencem a uma empresa específica.
3. A qual empresa pertencem os usuários atuais e se todos devem receber vínculo ativo.
4. Como tratar registros de progresso que não possam ser associados com segurança a um vínculo empresarial.
5. Se conteúdos antigos devem ser publicados imediatamente ou importados inicialmente como rascunho.

Nenhuma dessas informações deve ser presumida pelo script.

## Sequência segura de implementação

1. Preparar e validar as abas `BS_*` sem tocar nas abas legadas.
2. Conferir cabeçalhos, integridade estrutural e contagens; registrar a versão do esquema.
3. Fazer backup da planilha.
4. Criar a primeira empresa e os vínculos confirmados.
5. Migrar pessoas e contas com verificação de e-mail único.
6. Migrar treinamentos, módulos e aulas preservando referências legadas.
7. Migrar campanhas/matrículas e progresso somente após resolver empresa e vínculo.
8. Comparar contagens e amostras entre origem e destino.
9. Testar login, isolamento entre empresas, escopos e permissões.
10. Só então conectar gradualmente a interface ao modelo corporativo.

## Testes mínimos de aceitação

- Nenhuma aba legada foi removida, renomeada ou alterada durante a preparação.
- Cada e-mail corresponde a no máximo uma conta.
- Uma conta pode ter vínculos em empresas diferentes.
- Usuário de uma empresa não consulta pessoas, treinamentos privados ou progresso de outra empresa.
- Treinamento de plataforma só aparece para empresas conforme sua visibilidade ou concessão explícita.
- Treinamento de empresa não aparece para outra empresa sem compartilhamento autorizado.
- Permissões são verificadas no servidor em toda operação; ocultar botões na interface não é controle de segurança.
- Reexecutar a migração não cria duplicatas.
- IDs e histórico legados continuam rastreáveis.
