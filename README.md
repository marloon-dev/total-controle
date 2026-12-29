<div align="center">

<a href="https://marloon-dev.github.io/total-controle/lancamento/"><img src="public/icons/logo.svg" width="96" alt="Logótipo do Total Controle"></a>

# Total Controle

### Gestão simplificada para pequenos negócios em Portugal.

Pedidos (orçamentos, ordens de serviço e recibos), receitas, despesas, finanças, caixa, agenda, clientes, fornecedores, stock e serviços — no padrão de Portugal: **€, IVA, NIF e código postal 0000-000**.<br>
Os dados ficam no **Google Drive do dono do negócio** e a equipa trabalha sobre os mesmos dados. Sem servidor.

[![Site](https://img.shields.io/badge/site-no%20ar-11ae9d?style=flat-square&logo=googlechrome&logoColor=white)](https://marloon-dev.github.io/total-controle/lancamento/)
![Plataformas](https://img.shields.io/badge/Web%20%C2%B7%20Android%20%C2%B7%20iOS%20%C2%B7%20Mac%20%C2%B7%20Windows%20%C2%B7%20Linux-0d1e2b?style=flat-square)
![Dados](https://img.shields.io/badge/dados-no%20seu%20Google%20Drive-0b8a7c?style=flat-square&logo=googledrive&logoColor=white)

<a href="https://marloon-dev.github.io/total-controle/lancamento/"><img src="https://img.shields.io/badge/Conhecer%20o%20Total%20Controle-11ae9d?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Conhecer o Total Controle"></a>
<a href="https://marloon-dev.github.io/total-controle/"><img src="https://img.shields.io/badge/Abrir%20no%20navegador-0d1e2b?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Abrir no navegador"></a>

<br><br>

<img src="public/lancamento/img/inicio.png" alt="Ecrã Início do Total Controle">

</div>

---

## Como guarda os dados

```mermaid
flowchart LR
  subgraph App["Total Controle: um só código web (Vite + JS)"]
    UI["Menus e formulários"] --> DB["db.js<br>cópia no aparelho"]
    DB <--> Sync["sync.js<br>junta registo a registo"]
  end
  Sync <-->|"API REST v3 · drive.file"| GD[("Google Drive do dono<br>Total Controle/…dados.json")]
  Equipa["Colegas convidados"] -.->|"partilha do Drive"| GD
  App --> PWA["Navegador / PWA"]
  App --> Cap["Android e iOS<br>Capacitor"]
  App --> Tauri["Mac · Windows · Linux<br>Tauri (Rust)"]
```

- **Um ficheiro por negócio.** Todos os dados ficam em `Total Controle/<negócio> — dados.json`, no Drive do dono.
- **Funciona sem internet.** Cada aparelho guarda uma cópia; as alterações sobem ~1,5 s depois de guardar, e a app traz as da equipa a cada minuto, ao voltar à app e quando a internet volta.
- **Sem perder alterações.** `src/juntar.js` junta as duas cópias registo a registo: fica a versão mais recente de cada cliente, pedido, lançamento…; um registo apagado só desaparece se foi apagado depois da última alteração; as definições juntam-se por secção.
- **Equipa.** Em *Utilizadores e permissões*, o dono convida pelo e-mail da conta Google: a app partilha o ficheiro no Drive (o Google envia o convite) e guarda que menus cada pessoa vê. O colega entra, escolhe **Entrar no negócio de outra pessoa** e seleciona o ficheiro no seletor do Google Drive. Desativar ou eliminar o utilizador retira a partilha.
- **PIN e tema** são de cada aparelho e não vão para o Drive.

## Para desenvolvedores

```bash
npm install
npm run dev     # app:        http://localhost:5750
                # demo:       http://localhost:5750/?demo   (login e Drive simulados)
                # colega:     http://localhost:5750/?demo=colega@exemplo.pt
                # lançamento: http://localhost:5750/lancamento/index.html
npm test
```

| Caminho | O que é |
|---|---|
| `src/app.js` | Menu, rotas, arranque e estado da sincronização |
| `src/db.js` | Dados que as páginas usam (cópia local) |
| `src/sync.js`, `src/juntar.js`, `src/drive.js` | Sincronização com o Google Drive |
| `src/acesso.js`, `src/pages/utilizadores.js` | Equipa e permissões |
| `src/picker.js` | Seletor do Google Drive (abrir os dados partilhados por outra pessoa) |
| `src/auth/` | Login Google por plataforma: `web.js`, `native.js` (Android/iOS), `tauri.js` (computador) |
| `src/docs.js`, `src/imprimir.js` | Documentos (orçamento, OS, recibo, relatórios), impressão e PDF |
| `src/pages/` | Uma página por menu |
| `src-tauri/` | App de computador (Rust): login OAuth com PKCE, cofre de senhas, impressão, atualização |
| `android/`, `ios/` | Projetos nativos do Capacitor |
| `public/lancamento/` | Página de lançamento |
| `tools/icons.sh` | Gera os ícones de todas as plataformas a partir de `public/icons/*.svg` |

<details>
<summary><b>Configurar o Google Cloud</b></summary>

Tudo num projeto próprio do Google Cloud ("Total Controle"), para que os dados criados no telemóvel apareçam no computador e no navegador.

1. Ative a **Google Drive API** e a **Google Picker API**.
2. Em **Google Auth Platform**: público **Externo**, publicado **Em produção**, escopos `openid`, `email`, `profile` e `.../auth/drive.file`. Página inicial: `https://marloon-dev.github.io/total-controle/lancamento/`; política de privacidade: `https://marloon-dev.github.io/total-controle/privacidade.html`.
3. Crie as credenciais:

   | Tipo | Configuração | Onde vai |
   |---|---|---|
   | Cliente OAuth **Aplicativo da Web** | Origens: `http://localhost:5750` e `https://marloon-dev.github.io` | `VITE_GOOGLE_WEB_CLIENT_ID` (`.env` e variável do repositório) |
   | Cliente OAuth **App para computador** | — | `VITE_GOOGLE_DESKTOP_CLIENT_ID` (variável) e `GOOGLE_DESKTOP_CLIENT_SECRET` (segredo) |
   | Cliente OAuth **Android** | Pacote `app.totalcontrole` + SHA-1 da chave de assinatura | Não vai na app |
   | Cliente OAuth **iOS** | Bundle ID `app.totalcontrole` | `VITE_GOOGLE_IOS_CLIENT_ID` |
   | **Chave de API** | Restrita à Google Picker API e aos sites `https://marloon-dev.github.io/*` e `http://localhost:5750/*` | `VITE_GOOGLE_API_KEY` |
   | **Número do projeto** | Página inicial do projeto | `VITE_GOOGLE_APP_ID` |

4. `cp .env.example .env` e preencha. Depois, `npm run configure` regista o esquema de URL do iOS.
</details>

<details>
<summary><b>Publicar uma versão nova</b></summary>

1. Mude a versão **só** no `package.json` (Android e computador leem dali).
2. Commit e tag: `git tag -a v1.0.0 -m "Total Controle 1.0.0" && git push origin v1.0.0`
3. O GitHub Actions (`.github/workflows/release.yml`) cria um **release em rascunho** com os instaladores (`.dmg`, `.msi`, `-setup.exe`, `.AppImage`, `.deb`, `.rpm`, `.apk`, `.aab`, `.zip` web), as cópias de nome fixo usadas pela página de lançamento, o `latest.json` das atualizações, o `SHA256SUMS.txt` e o atestado de origem.
4. Quando tudo terminar, confira e clique em **Publish release**.

Antes do primeiro release: `bash scripts/android-keystore.sh` e `bash scripts/updater-key.sh` (geram as chaves e guardam-nas nos segredos do repositório; a cópia local fica em `~/Projetos/TotalControle-chaves` — guarde-a fora do computador).

**iOS:** o projeto está em `ios/`; compilar e publicar exige Xcode e uma conta Apple Developer. Até lá, no iPhone usa-se a versão do navegador (Adicionar ao ecrã principal).
</details>

## Documentos e faturação

Os orçamentos, ordens de serviço, recibos e relatórios **não são faturas**. Em Portugal, as faturas têm de ser emitidas em software certificado pela Autoridade Tributária.
