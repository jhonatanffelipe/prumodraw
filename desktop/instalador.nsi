; Instala só para a pessoa, sem pedir administrador. Chamado por montar.js.
Unicode true
!include MUI2.nsh
!include x64.nsh
!include WinVer.nsh
!define CHAVE "Software\Microsoft\Windows\CurrentVersion\Uninstall\Prumodraw"
!define PASTA "$LOCALAPPDATA\Programs\Prumodraw"

Name "Prumodraw"
OutFile "${SAIDA}"
InstallDir "${PASTA}"
RequestExecutionLevel user
SetCompress off ; o conteúdo já vem em 7z
!addplugindir /x86-unicode "${PLUGIN}"
BrandingText "Prumodraw ${VERSAO}"
VIProductVersion "${VERSAO}.0"
VIAddVersionKey ProductName "Prumodraw"
VIAddVersionKey FileDescription "Instalador do Prumodraw"
VIAddVersionKey FileVersion "${VERSAO}"
VIAddVersionKey ProductVersion "${VERSAO}"
VIAddVersionKey LegalCopyright "Jhonatan Nascimento. Licença MIT."

!define MUI_ICON "${ICONE}"
!define MUI_UNICON "${ICONE}"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Prumodraw.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Abrir o Prumodraw"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "PortugueseBR"

; Pede para o app fechar (ele salva antes) e espera soltar os arquivos.
!macro FECHAR
  nsExec::Exec 'taskkill /IM Prumodraw.exe'
  Pop $0
  ${If} $0 == 0
    Sleep 3000
  ${EndIf}
!macroend

Function .onInit
  ${IfNot} ${RunningX64}
  ${OrIfNot} ${AtLeastWin10}
    MessageBox MB_ICONSTOP "O Prumodraw precisa do Windows 10 ou mais novo, de 64 bits."
    Abort
  ${EndIf}
  ; A pasta é fixa: a desinstalação apaga a pasta inteira.
  StrCpy $INSTDIR "${PASTA}"
FunctionEnd

Section
  !insertmacro FECHAR
  RMDir /r "${PASTA}"
  SetOutPath "${PASTA}"
  InitPluginsDir
  File "/oname=$PLUGINSDIR\app.7z" "${ORIGEM}"
  Nsis7z::ExtractWithDetails "$PLUGINSDIR\app.7z" "Instalando %s…"
  Delete "$PLUGINSDIR\app.7z"
  ${IfNot} ${FileExists} "${PASTA}\Prumodraw.exe"
    Abort "Não consegui instalar. Feche o Prumodraw e tente de novo."
  ${EndIf}
  WriteUninstaller "${PASTA}\Desinstalar.exe"
  CreateShortCut "$SMPROGRAMS\Prumodraw.lnk" "${PASTA}\Prumodraw.exe"
  CreateShortCut "$DESKTOP\Prumodraw.lnk" "${PASTA}\Prumodraw.exe"
  WriteRegStr HKCU "Software\Classes\.excalidraw\OpenWithProgids" "Prumodraw.Desenho" ""
  WriteRegStr HKCU "Software\Classes\Prumodraw.Desenho" "" "Desenho do Excalidraw"
  WriteRegStr HKCU "Software\Classes\Prumodraw.Desenho\DefaultIcon" "" "${PASTA}\Prumodraw.exe,0"
  WriteRegStr HKCU "Software\Classes\Prumodraw.Desenho\shell\open\command" "" '"${PASTA}\Prumodraw.exe" "%1"'
  WriteRegStr HKCU "${CHAVE}" "DisplayName" "Prumodraw"
  WriteRegStr HKCU "${CHAVE}" "DisplayVersion" "${VERSAO}"
  WriteRegStr HKCU "${CHAVE}" "DisplayIcon" "${PASTA}\Prumodraw.exe"
  WriteRegStr HKCU "${CHAVE}" "Publisher" "Jhonatan Nascimento"
  WriteRegStr HKCU "${CHAVE}" "UninstallString" '"${PASTA}\Desinstalar.exe"'
  WriteRegDWORD HKCU "${CHAVE}" "NoModify" 1
  WriteRegDWORD HKCU "${CHAVE}" "NoRepair" 1
  WriteRegDWORD HKCU "${CHAVE}" "EstimatedSize" ${TAMANHO}
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd

; Os desenhos ficam em %APPDATA%\Prumodraw e não são apagados.
Section "Uninstall"
  !insertmacro FECHAR
  Delete "$SMPROGRAMS\Prumodraw.lnk"
  Delete "$DESKTOP\Prumodraw.lnk"
  RMDir /r "${PASTA}"
  DeleteRegValue HKCU "Software\Classes\.excalidraw\OpenWithProgids" "Prumodraw.Desenho"
  DeleteRegKey HKCU "Software\Classes\Prumodraw.Desenho"
  DeleteRegKey HKCU "${CHAVE}"
SectionEnd
