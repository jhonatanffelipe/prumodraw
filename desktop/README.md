# Desktop

Ainda não existe. Esta pasta guarda o lugar da versão para Windows.

O desenho todo vive em [`nucleo`](../nucleo), que não sabe em que aparelho está. A versão desktop precisa de:

1. Uma casca que abra `nucleo/dist` numa janela.
2. Uma implementação de `Plataforma`, a interface de [`plataforma.ts`](../nucleo/src/plataforma.ts): ler, gravar e apagar arquivos, "Salvar em…", colar imagem e receber arquivos abertos pelo sistema.
3. Para sincronizar, o bloco `nuvem` da mesma interface: entrar na conta Google e fazer os pedidos já autorizados.

A do Android, em [`MainActivity.java`](../android/java/br/com/jhonatan/prumodraw/MainActivity.java), serve de modelo. Compartilhar é opcional: sem ela, o botão some.

Os desenhos são arquivos `.excalidraw` comuns, então o mesmo arquivo abre nas duas versões.
