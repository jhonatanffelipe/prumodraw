#!/bin/bash
# Publica a versão atual em Releases, com os instaladores anexados. Roda no GitHub, pelo botão de .github/workflows/release.yml.
# Os instaladores vêm dos ramos `download` e `download-desktop`, para onde são enviados depois de montados e assinados.
set -euo pipefail; cd "$(dirname "$0")/.."
V=$(node -p "require('./nucleo/package.json').version"); O=$(mktemp -d); D=origin/download; W=origin/download-desktop
git rev-parse -q --verify $D >/dev/null || { echo "Nada a publicar: não há ramo download."; exit 0; }
tira() { mkdir -p "$(dirname "$2")"; git show "$1" > "$2"; [ -s "$2" ] || { echo "vazio: $1"; exit 1; }; }
# publica <versão> <commit> <notas> <é a mais recente> <arquivos…>: cria a release ou, se ela já existir, completa.
publica() {
  local v=$1 c=$2 n=$3 l=$4; shift 4
  if gh release view "v$v" >/dev/null 2>&1; then gh release upload "v$v" "$@" --clobber
  else gh release create "v$v" "$@" --target "$c" --title "Prumodraw $v" --notes "$n" --latest="$l"; fi
}

tira "$D:Prumodraw-$V.apk" "$O/novo/Prumodraw-Android.apk"
for f in Windows.exe Mac-Apple.tar.xz Mac-Intel.tar.xz; do tira "$W:Prumodraw-$V-$f" "$O/novo/Prumodraw-$f"; done
N="${NOTAS:-Visual novo, com tema claro e escuro, e Google Drive também no computador. Atualize todos os aparelhos juntos.}

| Aparelho | Arquivo |
| --- | --- |
| Tablet e celular Android | Prumodraw-Android.apk |
| Windows 10 ou superior | Prumodraw-Windows.exe |
| Mac com chip Apple | Prumodraw-Mac-Apple.tar.xz |
| Mac com Intel | Prumodraw-Mac-Intel.tar.xz |"
publica "$V" "$(git rev-parse HEAD)" "$N" true "$O"/novo/*

# Confere o que foi publicado e apaga os ramos: os arquivos ficam só nas releases.
mkdir "$O/volta"; gh release download "v$V" -D "$O/volta"
for f in "$O"/novo/*; do cmp "$f" "$O/volta/${f##*/}"; done
git push origin --delete download download-desktop
