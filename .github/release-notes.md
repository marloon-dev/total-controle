## Total Controle

Gestão simplificada para pequenos negócios em Portugal: pedidos, orçamentos, recibos, receitas, despesas, caixa, agenda, clientes e stock. Os dados ficam no **Google Drive do dono do negócio**; a app não tem servidor.

### Qual descarregar
| Aparelho | Ficheiro |
|---|---|
| **Navegador (qualquer aparelho)** | Abra https://marloon-dev.github.io/total-controle/ — no telemóvel, use "Adicionar ao ecrã principal" |
| **Android** | `Total-Controle-…-android.apk` |
| **Mac** (Apple Silicon e Intel) | `.dmg` |
| **Windows** | `.msi` ou `-setup.exe` |
| **Linux** | `.AppImage` (qualquer distribuição) ou `.deb` (Ubuntu/Debian) |
| **iPhone / iPad** | Pelo navegador (Safari → Partilhar → Adicionar ao ecrã principal) |

### Primeira abertura
- **Android:** permita "instalar apps desconhecidas" para o navegador ou gestor de ficheiros.
- **Mac:** clique com o botão direito na app → **Abrir** → **Abrir** (a app ainda não é assinada pela Apple).
- **Windows:** se aparecer "O Windows protegeu o computador", clique em **Mais informações → Executar mesmo assim**.
- **Linux (.AppImage):** dê permissão de execução (`chmod +x`) e abra.

### Atualizações
- **Computador:** a app avisa e atualiza-se sozinha ao clicar em "Atualizar agora".
- **Android:** a app avisa e descarrega o APK novo, que instala por cima mantendo os dados.
- **Navegador:** atualiza sozinho ao abrir.

### Verificar os ficheiros
`shasum -a 256 -c SHA256SUMS.txt --ignore-missing` e `gh attestation verify <ficheiro> --repo marloon-dev/total-controle`.
