<p align="center"><img src="docs/icone.png" width="120" alt="Ícone do Prumodraw"></p>

# Prumodraw

Desenho à mão, fluxogramas e anotações em cima de imagens, no Android, no Windows e no macOS.

![Fluxograma com as formas ligadas](docs/prints/02-fluxograma.png)

Feito sobre o [Excalidraw](https://github.com/excalidraw/excalidraw), com outra interface: ferramentas ao alcance do polegar, seis temas e os desenhos sincronizados pelo seu Google Drive.

## Instalar

### Android

1. Baixe o [Prumodraw.apk](https://github.com/jhonatanffelipe/prumodraw/raw/download/Prumodraw.apk) (2 MB) no aparelho.
2. Abra o arquivo e permita a instalação de fontes desconhecidas.

Requisitos: Android 8 ou superior e Android System WebView 90 ou mais novo. A única permissão é a de internet, usada só para o Google Drive.

### Windows

1. Baixe o [Prumodraw-Windows.exe](https://github.com/jhonatanffelipe/prumodraw/raw/download-desktop/Prumodraw-Windows.exe) (95 MB) e abra. Não pede administrador.
2. O app não tem assinatura paga. Se o Windows avisar, clique em **Mais informações** e depois em **Executar assim mesmo**.

Requisito: Windows 10 ou superior, de 64 bits.

### macOS

1. Baixe o arquivo do seu Mac: [chip Apple](https://github.com/jhonatanffelipe/prumodraw/raw/download-desktop/Prumodraw-Mac-Apple.tar.xz) (82 MB) ou [Intel](https://github.com/jhonatanffelipe/prumodraw/raw/download-desktop/Prumodraw-Mac-Intel.tar.xz) (91 MB).
2. Abra o arquivo e arraste o **Prumodraw** para a pasta **Aplicativos**.
3. Abra o app. O macOS vai recusar, porque ele não passou pela verificação da Apple. Em **Ajustes do Sistema > Privacidade e Segurança**, clique em **Abrir Mesmo Assim**. É só na primeira vez.

Requisito: macOS 13 ou superior.

## Google Drive

Toque em **Entrar com o Google** e escolha a conta. Na primeira vez, dê nome à pasta; nos outros aparelhos, ela é achada sozinha.

- Os desenhos ficam nessa pasta, como arquivos `.excalidraw`, com as mesmas subpastas do app.
- Sem internet, tudo continua funcionando; as mudanças vão quando a conexão voltar.
- O mesmo desenho mexido em dois aparelhos é juntado risco por risco: nada é sobrescrito.
- O app só enxerga a pasta que ele criou, nada mais do seu Drive. Você pode mover e renomear essa pasta no próprio Drive.

Entrar é opcional. Veja a [política de privacidade](PRIVACIDADE.md).

## Desenhar

![Rascunho de telas feito à mão](docs/prints/03-desenho-livre.png)

- Caneta, marca-texto e borracha. O traço engrossa com a pressão da caneta.
- Quando o app percebe uma caneta, o dedo passa a só mover a tela. Dá para mudar em Configurações.
- Retângulo, círculo, losango, seta e linha, com traço reto, à mão ou solto.
- Seis letras: solta, de caderno, de forma, a do Excalidraw, normal e código.
- Toque duas vezes numa forma para escrever dentro dela.

## Fluxogramas

Toque em **Formas de fluxo** e escolha: início/fim, processo, decisão, dados, banco ou nota. Com uma forma escolhida, a próxima já nasce ligada nela, e os botões **+** em volta fazem o mesmo. Mover uma forma leva as setas junto. Da decisão saem o "sim" e o "não".

## Riscar uma imagem

![Página de um site com anotações por cima](docs/prints/04-riscar-imagem.png)

Cole, escolha da galeria, tire uma foto ou compartilhe de outro app para o Prumodraw. A imagem entra travada embaixo: você risca por cima e a borracha não a apaga. Na exportação dá para levar só os riscos.

## Exportar

![Janela de exportação](docs/prints/05-exportar.png)

PNG, SVG, PDF ou `.excalidraw`, com o fundo do tema, claro ou transparente. **Salvar em…** abre a escolha de pasta do Android, onde o Google Drive aparece se estiver instalado. O `.excalidraw` abre em [excalidraw.com](https://excalidraw.com), e os de lá abrem aqui.

## Organizar

| Início | Temas |
| --- | --- |
| ![Pastas e desenhos recentes](docs/prints/01-inicio.png) | ![Os seis temas](docs/prints/06-temas.png) |

As cores do desenho acompanham o tema: o que é claro no Drácula fica escuro no GitHub Claro.

![O mesmo fluxograma no tema claro](docs/prints/07-claro.png)

## No celular

| Início | Desenho | Fluxograma |
| --- | --- | --- |
| ![](docs/prints/08-celular-inicio.png) | ![](docs/prints/09-celular-desenho.png) | ![](docs/prints/10-celular-fluxo.png) |

## Limites desta versão

- Sem entrar no Google Drive, os desenhos ficam só no aparelho e somem com o app.
- A sincronização acontece com o app aberto, não em segundo plano.
- Ainda não há OneDrive.
- Ainda não há tabelas de banco de dados com relacionamentos.
- No Windows e no macOS ainda não há login com o Google: os desenhos ficam no computador. Para levar de um aparelho a outro, use **Exportar** em `.excalidraw` ou a cópia de segurança.
- No computador, o app não se atualiza sozinho.

## Como funciona

| Pasta | Papel |
| --- | --- |
| [`nucleo`](nucleo) | O app inteiro: interface, desenho, temas e exportação, em React e TypeScript |
| [`android`](android) | A casca do APK, em Java: arquivos, câmera, compartilhamento e conta Google |
| [`desktop`](desktop) | A casca do Windows e do macOS, em Electron: arquivos, janela, menu e instalador |
| [`testes`](testes) | Verificações e prints |

[`sincronia.ts`](nucleo/src/sincronia.ts) decide o que enviar e baixar, e [`juntar.ts`](nucleo/src/juntar.ts) une duas versões de um desenho. O login usa as contas do próprio Android, em [`Google.java`](android/java/br/com/jhonatan/prumodraw/Google.java): não há senha nem chave no código.

O núcleo só fala com o aparelho por [`plataforma.ts`](nucleo/src/plataforma.ts). É essa separação que deixa os três sistemas usarem o mesmo desenho.

## Testes

`python3 testes/testar.py` faz 41 verificações da interface em um navegador, com a mesma montagem que vai no APK e uma ponte Android de mentira. `python3 testes/nuvem.py` faz mais 24, com dois aparelhos e um Google Drive de mentira. `python3 testes/desktop.py` faz 21 no Electron de verdade, com um Google de mentira. `python3 testes/prints.py` refaz os prints. Todos pedem Playwright; o Google Chrome só não é usado pelo do desktop.

## Gerar o APK

Em um Ubuntu 24.04, com Node 22 e os pacotes `aapt apksigner zipalign dalvik-exchange`:

```bash
SDK=/pasta/com/android-34 scripts/apk.sh
```

Sem `CHAVE` e `SENHA`, o APK sai com uma assinatura de teste, que não atualiza por cima da oficial e que o Google Drive não reconhece.

## Gerar para Windows e macOS

`scripts/desktop.sh` gera os três arquivos em um Linux. O que instalar antes está no começo do script; os detalhes, em [`desktop`](desktop).

## Licença

[MIT](LICENSE). As licenças do Excalidraw, do React, dos ícones Lucide e das letras estão em [`LICENCAS.txt`](nucleo/publico/LICENCAS.txt).
