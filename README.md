<p align="center"><img src="docs/icone.png" width="120" alt="Ícone do Prumodraw"></p>

# Prumodraw

Desenho à mão, fluxogramas e anotações em cima de imagens, no tablet e no celular Android.

![Fluxograma com as formas ligadas](docs/prints/02-fluxograma.png)

Feito sobre o [Excalidraw](https://github.com/excalidraw/excalidraw), com outra interface: ferramentas ao alcance do polegar, seis temas e tudo guardado no aparelho.

## Instalar

1. Baixe o `Prumodraw.apk` na [página de versões](https://github.com/jhonatanffelipe/prumodraw/releases/latest) (2 MB).
2. Abra o arquivo e permita a instalação de fontes desconhecidas.

Requisitos: Android 8 ou superior e Android System WebView 90 ou mais novo. O app não pede nenhuma permissão, nem de internet.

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

- Os desenhos ficam só no aparelho, e desinstalar o app apaga tudo. Use **Configurações › Guardar cópia de tudo**.
- Ainda não há login nem sincronização com Google Drive ou OneDrive.
- Ainda não há tabelas de banco de dados com relacionamentos.
- Ainda não há versão desktop.

## Como funciona

| Pasta | Papel |
| --- | --- |
| [`nucleo`](nucleo) | O app inteiro: interface, desenho, temas e exportação, em React e TypeScript |
| [`android`](android) | A casca do APK, em Java: arquivos, câmera, compartilhamento e assinatura |
| [`desktop`](desktop) | O lugar da versão para Windows |
| [`testes`](testes) | Verificações e prints |

O núcleo só fala com o aparelho por [`plataforma.ts`](nucleo/src/plataforma.ts). É essa separação que deixa a versão desktop usar o mesmo desenho.

## Testes

`python3 testes/testar.py` faz 41 verificações da interface em um navegador, com a mesma montagem que vai no APK e uma ponte Android de mentira. `python3 testes/prints.py` refaz os prints. Os dois pedem Google Chrome e Playwright.

## Gerar o APK

Em um Ubuntu 24.04, com Node 22 e os pacotes `aapt apksigner zipalign dalvik-exchange`:

```bash
SDK=/pasta/com/android-34 scripts/apk.sh
```

Sem `CHAVE` e `SENHA`, o APK sai com uma assinatura de teste, que não atualiza por cima da oficial.

## Licença

[MIT](LICENSE). As licenças do Excalidraw, do React, dos ícones Lucide e das letras estão em [`LICENCAS.txt`](nucleo/publico/LICENCAS.txt).
