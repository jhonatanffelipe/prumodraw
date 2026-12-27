#!/bin/bash
# Publica a versão atual em Releases, com os instaladores anexados. Roda no GitHub, pelo botão de .github/workflows/release.yml.
# Os instaladores vêm dos ramos `download` e `download-desktop`, para onde são enviados depois de montados e assinados.
# FALSO=1 só mostra o que faria.
set -euo pipefail; cd "$(dirname "$0")/.."
V=$(node -p "require('./nucleo/package.json').version"); O=$(mktemp -d); D=origin/download; W=origin/download-desktop
gh() { if [ "${FALSO:-}" ]; then echo "gh $*"; [ "$1 $2" != "release view" ]; else command gh "$@"; fi; }
tira() { mkdir -p "$(dirname "$2")"; git show "$1" > "$2"; [ -s "$2" ] || { echo "vazio: $1"; exit 1; }; }
# publica <versão> <commit> <notas> <é a mais recente> <arquivos…>: cria a release ou, se ela já existir, completa.
publica() {
  local v=$1 c=$2 n=$3 l=$4; shift 4
  if gh release view "v$v" >/dev/null 2>&1; then gh release upload "v$v" "$@" --clobber
  else gh release create "v$v" "$@" --target "$c" --title "Prumodraw $v" --notes "$n" --latest="$l"; fi
}

# As duas primeiras versões, que ficaram sem o arquivo. Os commits são os do ramo download.
velha() { tira "$2:Prumodraw.apk" "$O/$1/Prumodraw-Android.apk"; publica "$1" "$3" "$4" false "$O/$1/Prumodraw-Android.apk"; }
if [ "${ANTIGAS:-}" = true ]; then
  velha 0.1.0 d3ee7a7651fb0f0441953fe6660e98ba49d069e7 bf1d6783e8ab77dc8d59a43b0550b2e095d003a8 "Primeira versão, para tablet e celular Android."
  velha 0.2.0 03ebac23547ffeb42233f9944da9de4a625fa581 1669f2ea9f3a37e9b4e7c89dfe053399f50170b7 "Login com o Google e desenhos sincronizados pelo Drive."
fi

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
