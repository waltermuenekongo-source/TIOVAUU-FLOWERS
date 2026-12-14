# TIOVAUU Flowers — versão para Visual Studio Code

Esta versão permite abrir e executar o sistema no teu computador, sem Google Apps Script e sem instalar bibliotecas adicionais.

## O que está incluído

- **Site público:** catálogo, filtros por tipo e preço e formulário de encomenda.
- **Painel ADM separado:** login, visão geral, monitorização de encomendas e atualização do estado.
- **Gestão da loja:** editar nome, logotipo, WhatsApp, telefone, email e frase de boas-vindas.
- **Gestão de buquês:** adicionar, editar e apagar produtos, fotografias e preços perto/longe.
- **Categorias:** editar os tipos de buquê apresentados aos clientes.
- **Zonas de entrega:** definir os municípios com preço de perto.
- **Relatórios:** totais de pedidos, estados e estimativa dos pedidos concluídos.
- **Atualização automática:** catálogo verifica alterações periodicamente; ADM atualiza a cada 30 segundos.
- **Dados locais:** catálogo, encomendas e fotografias ficam guardados nas pastas `data` e `uploads`.

## 1. Instalar Node.js

Instala o Node.js 18 ou superior a partir de:

https://nodejs.org/

Depois de instalar, fecha e volta a abrir o Visual Studio Code.

Para confirmar a instalação, abre o terminal do VS Code e executa:

```bash
node --version
```

Deverá aparecer uma versão `v18` ou superior.

## 2. Abrir o projeto no VS Code

1. Extrai o ZIP para uma pasta do teu computador, por exemplo `Documentos/TIOVAUU_Flowers_VSC`.
2. Abre o Visual Studio Code.
3. Escolhe **Ficheiro → Abrir pasta**.
4. Seleciona a pasta `TIOVAUU_Flowers_VSC` que extraíste.

Não abras apenas o ficheiro HTML. Abre a pasta completa do projeto.

## 3. Alterar a senha do administrador

Abre `config.json`. Por defeito, a configuração inicial é:

```json
{
  "adminUser": "admin",
  "adminPassword": "TIOVAUU@2026"
}
```

Altera a senha para uma palavra-passe privada antes de usar o painel. Mantém as aspas e não apagues as vírgulas do JSON.

**Acesso inicial do painel:**
- Utilizador: `admin`
- Senha inicial: `TIOVAUU@2026` (altera-a em `config.json`).

## 4. Iniciar o programa

### Opção A — Windows

No Explorador de Ficheiros, faz duplo clique em `INICIAR_WINDOWS.bat`.

### Opção B — terminal do VS Code

No VS Code, abre **Terminal → Novo terminal** e executa:

```bash
node server.js
```

Não feches o terminal enquanto estiveres a utilizar o site.

## 5. Abrir os dois endereços

No navegador do teu computador:

- **Clientes:** http://localhost:3000/
- **Administrador:** http://localhost:3000/admin

O acesso ADM apresenta um ecrã de utilizador e senha. O endereço dos clientes não mostra o painel de administração.

## 6. Usar noutro telemóvel ou computador na mesma rede Wi-Fi

Quando o servidor inicia, o terminal apresenta também os endereços de rede disponíveis, por exemplo `http://192.168.1.20:3000/`.

1. Liga o telemóvel e o computador à mesma rede Wi-Fi.
2. Abre no telemóvel o endereço IP que o terminal mostrou.
3. Para o ADM, acrescenta `/admin` ao mesmo endereço.

Se o Windows Firewall perguntar, permite a ligação apenas em redes privadas de confiança. O endereço `localhost` funciona apenas no próprio computador.

## 7. Onde ficam guardados os dados

- `data/store.json`: dados da loja, categorias e catálogo de buquês.
- `data/orders.json`: encomendas recebidas.
- `uploads/`: fotografias e logotipo carregados pelo administrador.

Faz cópias de segurança destas três localizações. Não apagues estes ficheiros quando atualizares o código.

## Importante sobre publicação na Internet

Esta versão é executada localmente. `localhost` **não é um link público da Internet**. Os endereços IP apresentados funcionam apenas para dispositivos que consigam chegar ao computador pela mesma rede.

Para disponibilizar o site a clientes fora da tua rede Wi-Fi, será necessário alojar o servidor numa plataforma com HTTPS, configurar uma senha de administrador forte e definir armazenamento persistente para os dados e fotografias. Não exponhas diretamente o computador pessoal à Internet nem abras portas do router sem configurar segurança e alojamento apropriados.

## Limitações desta versão local

- As encomendas ficam guardadas em ficheiros JSON no computador que executa o servidor.
- O sistema abre o WhatsApp da loja para continuar o contacto, mas não envia mensagens automaticamente em segundo plano.
- O email de notificação automática não está ligado nesta versão local.
- Os relatórios apresentam estimativas calculadas pelos preços das encomendas; não são comprovativos de pagamentos recebidos.
- O utilizador e a senha ADM são configurados em `config.json`. Protege esse ficheiro e não o publiques num repositório público.

## Estrutura de ficheiros

```text
TIOVAUU_Flowers_VSC/
├── server.js
├── config.json
├── package.json
├── README_PT.md
├── INICIAR_WINDOWS.bat
├── INICIAR_LINUX_MAC.sh
├── data/
│   ├── store.json
│   └── orders.json
├── uploads/
└── public/
    ├── index.html
    ├── admin.html
    ├── css/style.css
    ├── js/client.js
    ├── js/admin.js
    └── assets/bouquet-placeholder.svg
```


## Publicação gratuita com Render + Supabase

Esta versão suporta armazenamento persistente de catálogo/configuração e encomendas no Supabase quando as duas variáveis abaixo estão definidas no ambiente do servidor:

- `SUPABASE_URL`: Project URL do Supabase.
- `SUPABASE_SECRET_KEY`: chave secreta `sb_secret_...` (somente no servidor; nunca no navegador ou GitHub).
- `ADMIN_USER`: utilizador de acesso ao painel ADM (por exemplo, `admin`).
- `ADMIN_PASSWORD`: cria uma senha forte e exclusiva para o painel ADM. É obrigatória no Render.

No Render, adiciona estas variáveis em **Environment**. Não coloques a chave secreta em ficheiros HTML/JS nem num repositório Git.

### Preparação do Supabase Storage para imagens

No SQL Editor, executa uma vez:

```sql
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('tiovauu-images', 'tiovauu-images', true, 3145728,
        ARRAY['image/jpeg','image/png','image/webp','image/gif'])
ON CONFLICT (id) DO UPDATE SET public = true;
```

O servidor faz upload das imagens usando a chave secreta e devolve URLs públicas do bucket. A chave secreta permanece no ambiente do Render.

### GitHub

Antes de enviar, confirma que `.gitignore` está a excluir `.env`, `config.json`, `data/` e `uploads/`. Não publiques palavras-passe, chaves nem dados reais de clientes.

### Render

Cria um Web Service a partir do repositório GitHub, escolhe o plano Free, define Build Command `npm install` e Start Command `npm start`. Adiciona `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `ADMIN_USER` e `ADMIN_PASSWORD` em Environment. O Render define a variável `PORT` automaticamente.

O plano gratuito pode suspender o serviço quando fica inativo. A disponibilidade, limites e regras dos planos gratuitos podem mudar; verifica as condições atuais antes de publicar.
