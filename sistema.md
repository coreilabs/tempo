Crie um sistema web local, responsivo, moderno e simples para gerenciamento e divisão automática de tempo de uso de computador do Centro Terapêutico Amor Fraterno.

O sistema deve ser feito exclusivamente com:

- HTML5
- CSS3
- JavaScript ES6 puro

Não utilizar backend.
Não utilizar Node.js.
Não utilizar Express.
Não utilizar SQLite.
Não utilizar banco de dados externo.
Não depender de servidor para funcionar.

O sistema deve rodar localmente no navegador Chromium, Chrome ou Edge, podendo ser aberto diretamente pelo arquivo `index.html`.

REQUISITOS GERAIS:

- Sistema totalmente local
- Funcionamento offline-first
- Persistência de dados local usando IndexedDB
- Usar localStorage como fallback simples quando necessário
- Interface moderna, limpa, acolhedora e acessível
- Idioma totalmente em português do Brasil
- Layout responsivo para desktop e tablet
- Tema visual leve e comunitário
- Mostrar horários em formato humanizado
- Sons opcionais para alertas
- Auto-save automático
- Nenhum dado deve sair do navegador do usuário

BIBLIOTECAS PERMITIDAS:

- DataTables em português brasileiro
- SweetAlert2
- Day.js ou Luxon
- Bootstrap 5 opcional
- jsPDF opcional para exportação em PDF

Preferencialmente usar bibliotecas via CDN, mas organizar o código de forma que seja possível baixar os arquivos e usar tudo localmente/offline.

SEGURANÇA:

- Área administrativa protegida por senha
- Senha admin fixa:
  Amor123456
- Tela de login administrativo simples
- Configurações acessíveis apenas após autenticação
- A autenticação pode ser armazenada apenas durante a sessão atual do navegador
- Não é necessário sistema real de usuários

FUNCIONALIDADES PRINCIPAIS:

Cadastro diário de participantes:

- Adicionar nome da pessoa
- Editar nome
- Remover nome
- Ordenar lista automaticamente
- Data automática do dia atual
- Histórico de dias anteriores
- Recalcular horários automaticamente ao adicionar, editar ou remover participantes

Divisão automática do tempo:

O sistema deve calcular automaticamente o tempo disponível do dia e dividir igualmente entre todos os participantes cadastrados.

HORÁRIOS DISPONÍVEIS PADRÃO:

Dias de semana:

- 16:00 às 18:30
- 19:00 às 19:30

Fins de semana:

- 09:00 às 11:30
- 12:00 às 18:30

REGRAS DE NEGÓCIO:

- Detectar automaticamente se é dia útil ou fim de semana
- Somar os blocos de horário disponíveis
- Respeitar os intervalos entre os blocos
- O tempo nunca pode ultrapassar os horários permitidos
- Dividir igualmente o tempo total entre os participantes
- Se houver apenas 1 participante, ele recebe todo o tempo disponível
- Se não houver participantes, exibir:
  “Nenhum participante cadastrado”
- Caso alguém seja removido, recalcular automaticamente todos os horários
- Exibir para cada participante:
  - horário de início
  - horário de término
  - duração total
  - tempo restante, quando aplicável

EXEMPLO:

Dia útil:

- 16:00 às 18:30 = 2h30
- 19:00 às 19:30 = 30min
- Total = 3 horas

Se houver 6 participantes:

- cada participante recebe 30 minutos

Exibir:

- João → 16:00 às 16:30
- Maria → 16:30 às 17:00
- Carlos → 17:00 às 17:30

CRONÔMETRO E ACOMPANHAMENTO EM TEMPO REAL:

- Mostrar relógio atual grande no topo
- Mostrar participante atual
- Mostrar próximo participante
- Mostrar barra de progresso do tempo
- Mostrar contagem regressiva humanizada

Exemplos:

- “faltam 12 minutos”
- “faltam 1 hora e 5 minutos”
- “tempo encerrando”
- “tempo encerrado”

Também deve ter:

- Atualização automática em tempo real
- Destaque visual para o participante atual
- Destaque visual para o próximo participante
- Destaque visual quando o tempo estiver acabando
- Botão para pausar/retomar o tempo
- Botão para avançar para o próximo participante
- Recalcular automaticamente quando necessário

ALERTAS E NOTIFICAÇÕES:

Como o sistema não terá backend, não usar notificações push reais com servidor.

Usar apenas recursos locais do navegador:

- Notification API local, quando disponível
- Solicitar permissão de notificações ao abrir o sistema
- Alertas visuais dentro da tela
- Sons opcionais no navegador

Alertas necessários:

- 5 minutos antes do término
- 1 minuto antes do término
- tempo encerrado

PAINEL ADMINISTRATIVO:

Área administrativa com login por senha contendo:

- Configuração dos horários disponíveis
- Ativar/desativar sons
- Ativar/desativar modo escuro
- Exportar dados em JSON
- Importar backup JSON
- Exportar PDF da escala diária
- Limpar histórico
- Gerenciar configurações gerais
- Ver logs administrativos simples
- Restaurar horários padrão

PERSISTÊNCIA LOCAL:

Salvar localmente no navegador:

- participantes do dia
- configurações
- histórico
- horários personalizados
- modo escuro
- status dos sons
- último estado do sistema
- logs administrativos
- backups automáticos em JSON

Usar IndexedDB como armazenamento principal.

Usar localStorage apenas para:

- configurações simples
- fallback
- preferências rápidas

TELAS NECESSÁRIAS:

1. Tela principal

Deve conter:

- relógio atual
- participante atual
- próximo participante
- lista do dia
- tempo restante
- barra de progresso
- próximos participantes
- botões principais de operação

2. Tela administrativa

Deve conter:

- login
- configurações
- horários
- histórico
- exportação/importação
- modo escuro
- limpeza de dados

3. Tela de histórico

Deve conter:

- participantes por dia
- tempos distribuídos
- relatórios simples
- opção de exportar dados
- opção de imprimir escala diária

MELHORIAS IMPORTANTES:

- Pausar/retomar tempo
- Avançar para próximo participante
- Recalcular automaticamente
- Modo escuro
- Backup automático em JSON
- Exportar PDF
- Auto-save
- Detecção de inatividade
- Tela cheia/kiosk mode
- Instalação como PWA
- Funcionamento offline
- Cache local via Service Worker
- Manifest para PWA

REQUISITOS VISUAIS:

- Painel bonito e intuitivo
- Cartões informativos
- Tabela elegante com DataTables
- Cores suaves
- Relógio grande no topo
- Interface amigável para pessoas leigas
- Botões grandes e claros
- Boa legibilidade
- Contraste acessível
- Layout responsivo para desktop e tablet

REQUISITOS TÉCNICOS:

Organizar o projeto em arquivos separados:

- index.html
- style.css
- app.js
- storage.js
- service-worker.js
- manifest.json

Código deve ser:

- limpo
- comentado apenas onde necessário
- modular
- fácil de manter
- fácil de expandir

Não criar backend.
Não criar banco SQLite.
Não criar script SQL.
Não criar APIs.
Não criar autenticação com servidor.

ENTREGA ESPERADA:

Entregar um projeto completo contendo:

- estrutura de pastas
- HTML, CSS e JavaScript funcionais
- persistência local com IndexedDB/localStorage
- PWA básico com service worker e manifest
- exemplo funcional completo
- instruções simples de execução
- instruções para abrir localmente no navegador
- instruções opcionais para usar um servidor estático apenas para testar PWA, sem backend

Priorizar estabilidade, simplicidade operacional e facilidade de uso para um ambiente terapêutico e comunitário.
