#!/bin/bash
# Gera o APK sem Gradle: vite, javac, dx, aapt, zipalign e apksigner (no Ubuntu: aapt apksigner zipalign dalvik-exchange).
# SDK: pasta com android-34/android.jar. CHAVE e SENHA: a assinatura; sem elas, usa uma chave local só para teste.
set -e; R=$(cd "$(dirname "$0")/.." && pwd); unset JAVA_TOOL_OPTIONS _JAVA_OPTIONS
: "${SDK:?defina SDK}"; J=$SDK/android-34/android.jar; O=$R/build; rm -rf "$O"/{gen,cls,dex,assets}; mkdir -p "$O"/{gen,cls,dex,assets}
cd "$R/nucleo"; [ -d node_modules ] || npm ci; npm run tipos; npm run build; cp -r dist "$O/assets/web"
V=$(node -p "require('./package.json').version"); grep -q "versionName=\"$V\"" "$R/android/AndroidManifest.xml" || { echo "A versão do AndroidManifest.xml não é $V"; exit 1; }
cd "$R/android"
aapt package -f -m -J "$O/gen" -M AndroidManifest.xml -S res -A "$O/assets" -I "$J" -F "$O/app.apk"
javac -nowarn -encoding UTF-8 -source 8 -target 8 -bootclasspath "$J" -d "$O/cls" $(find java "$O/gen" -name '*.java') 2>&1 | grep -v "^Note\|^warning\|^[0-9]* warning" || true
java -cp /usr/share/java/com.android.dx.jar com.android.dx.command.Main --dex --min-sdk-version=26 --output="$O/dex/classes.dex" "$O/cls"
(cd "$O/dex"; zip -q ../app.apk classes.dex)
zipalign -f 4 "$O/app.apk" "$O/alinhado.apk"
export SENHA=${SENHA:-prumodraw-teste}; CHAVE=${CHAVE:-$O/teste.jks}
[ -f "$CHAVE" ] || keytool -genkeypair -keystore "$CHAVE" -storepass "$SENHA" -keypass "$SENHA" -alias prumodraw -keyalg RSA -keysize 4096 -validity 20000 -dname "CN=Prumodraw" 2>/dev/null
apksigner sign --ks "$CHAVE" --ks-pass env:SENHA --out "$O/Prumodraw.apk" "$O/alinhado.apk"
apksigner verify --verbose "$O/Prumodraw.apk" | head -4; ls -l "$O/Prumodraw.apk"
