# Desktop

A casca do Prumodraw para Windows e macOS, em Electron. O app inteiro continua em [`nucleo`](../nucleo); aqui só há o que depende do computador.

| Arquivo | Papel |
| --- | --- |
| [`src/principal.js`](src/principal.js) | Janela, arquivos, menu do macOS e abertura de `.excalidraw` pelo sistema |
| [`src/ponte.cjs`](src/ponte.cjs) | O pouco que a página pode pedir ao computador |
| [`src/google.js`](src/google.js) | Login no Google pelo navegador e pedidos ao Drive |
| [`montar.js`](montar.js) | Gera o instalador do Windows e os apps do macOS |
| [`instalador.nsi`](instalador.nsi) | O instalador, que não pede administrador |

Do lado do núcleo, a parte do computador é a função `desktop` de [`plataforma.ts`](../nucleo/src/plataforma.ts).

## Rodar sem montar

```bash
(cd nucleo && npm ci && npm run build)
cd desktop && npm ci && npx electron .
```

## Atalhos

| Tecla | O que faz |
| --- | --- |
| Ctrl+N | Novo desenho |
| Ctrl+O | Abrir arquivo |
| Ctrl+W | Fechar a aba |
| Ctrl+Tab | Próxima aba |

No macOS, use Cmd, menos em Ctrl+Tab. Os atalhos de desenho são os do Excalidraw.

## Google Drive

O login só aparece se existir `src/google.json`, com o cliente do tipo **App para computador** criado no Google Cloud:

```json
{ "client_id": "…", "client_secret": "…" }
```

O arquivo fica fora do repositório. O Google não trata esse segredo como confidencial em apps instalados; quem protege o login é o PKCE.

## Assinatura

Os apps saem sem certificado pago, por isso os avisos na primeira abertura. No macOS vai uma assinatura local, sem a qual os Macs com chip Apple não abrem o app. Para tirar os avisos seria preciso o Apple Developer Program e um certificado de código para Windows.
