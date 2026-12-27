package br.com.jhonatan.prumodraw;

import android.accounts.AccountManager;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.util.Log;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** A casca do Android: mostra o núcleo (assets/web) e faz por ele o que só o aparelho faz. */
public final class MainActivity extends Activity {
    private static final String CASA = "https://localhost/";
    private static final int PEDE_ARQUIVO = 1, PEDE_DESTINO = 2, PEDE_CONTA = 3;
    private static final int LIMITE = 60 * 1024 * 1024;

    private SharedPreferences prefs;
    private WebView web;
    private volatile boolean pronto;
    private File acervo;
    private ValueCallback<Uri[]> escolha;
    private File foto;
    private int destinoId;
    private byte[] destinoDados;
    private Intent recebido;
    private Google google;
    private int contaId;
    private final ExecutorService rede = Executors.newSingleThreadExecutor();

    // ── ciclo de vida ──────────────────────────────────────────────────

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        prefs = getSharedPreferences("prumodraw", MODE_PRIVATE);
        google = new Google(this, prefs);
        acervo = new File(getFilesDir(), "acervo");
        acervo.mkdirs();
        // Ao recriar a tela, o mesmo Intent volta: só vale na primeira vez.
        if (b == null) recebido = getIntent();
        pintar(prefs.getString("barra", "#21222c"), prefs.getBoolean("claro", false));
        PackageInfo w = WebView.getCurrentWebViewPackage();
        int v = 0;
        try { if (w != null) v = Integer.parseInt(w.versionName.split("\\.")[0]); } catch (RuntimeException ignored) { }
        if (v > 0 && v < 90) new AlertDialog.Builder(this).setTitle("Atualize o Android System WebView")
            .setMessage("A versão deste aparelho (" + v + ") é antiga demais. Atualize o Android System WebView na Play Store e abra o Prumodraw de novo.")
            .setPositiveButton("Entendi", null).show();
        montar();
    }

    private void montar() {
        pronto = false;
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor(prefs.getString("barra", "#21222c")));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        web.addJavascriptInterface(new Ponte(), "Nativo");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return servir(r.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !r.getUrl().toString().equals(CASA); }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                // O Android tirou a memória da tela. O desenho é gravado a cada mudança, então é só abrir de novo.
                v.destroy();
                montar();
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> f, FileChooserParams p) { escolher(f, p); return true; }
        });
        setContentView(web);
        web.loadUrl(CASA);
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); recebido = i; entregar(); }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
    @Override protected void onPause() { if (web != null) web.onPause(); super.onPause(); }
    @Override protected void onDestroy() { rede.shutdown(); if (web != null) web.destroy(); super.onDestroy(); }

    @Override
    public void onBackPressed() {
        if (web == null || !pronto) { super.onBackPressed(); return; }
        web.evaluateJavascript("!!(window.__voltar&&window.__voltar())", new ValueCallback<String>() {
            @Override public void onReceiveValue(String r) { if (!"true".equals(r)) moveTaskToBack(true); }
        });
    }

    private void js(final String s) {
        runOnUiThread(new Runnable() { @Override public void run() { if (web != null && !isDestroyed()) web.evaluateJavascript(s, null); } });
    }

    private void pintar(String cor, boolean claro) {
        int c = Color.parseColor(cor);
        getWindow().setStatusBarColor(c);
        getWindow().setNavigationBarColor(c);
        getWindow().getDecorView().setSystemUiVisibility(claro ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0);
        if (web != null) web.setBackgroundColor(c);
    }

    // ── a interface, servida de dentro do APK ──────────────────────────

    private WebResourceResponse servir(Uri u) {
        // blob: e data: são da própria página; qualquer outro endereço fica sem resposta.
        if ("blob".equals(u.getScheme()) || "data".equals(u.getScheme())) return null;
        String p = u.getPath();
        if ("localhost".equals(u.getHost()) && p != null && !p.contains("..")) {
            String n = p.length() < 2 ? "index.html" : p.substring(1);
            try {
                InputStream e = getAssets().open("web/" + n);
                return new WebResourceResponse(tipo(n), tipo(n).startsWith("text/") ? "utf-8" : null, 200, "OK", Collections.singletonMap("Cache-Control", "no-cache"), e);
            } catch (IOException ignored) { }
        }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Nao existe", Collections.<String, String>emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    private static String tipo(String n) {
        String x = n.substring(n.lastIndexOf('.') + 1);
        switch (x) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "woff2": return "font/woff2";
            case "svg": return "image/svg+xml";
            case "wasm": return "application/wasm";
            default: return "application/octet-stream";
        }
    }

    // ── trazer arquivos ────────────────────────────────────────────────

    private void escolher(ValueCallback<Uri[]> f, WebChromeClient.FileChooserParams p) {
        if (escolha != null) escolha.onReceiveValue(null);
        escolha = f;
        foto = null;
        String[] aceita = p.getAcceptTypes();
        boolean imagem = aceita != null && aceita.length > 0 && aceita[0].startsWith("image/");
        Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(imagem ? "image/*" : "*/*");
        Intent c = Intent.createChooser(i, imagem ? "De onde vem a imagem?" : "Abrir arquivo");
        if (imagem) {
            foto = new File(Arquivos.pasta(this), "foto.jpg");
            foto.delete();
            Uri u = Arquivos.de("foto.jpg");
            Intent k = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, u).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            k.setClipData(ClipData.newRawUri("", u));
            c.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[] { k });
        }
        try { startActivityForResult(c, PEDE_ARQUIVO); }
        catch (ActivityNotFoundException e) { escolha.onReceiveValue(null); escolha = null; }
    }

    @Override
    protected void onActivityResult(int pedido, int r, Intent d) {
        super.onActivityResult(pedido, r, d);
        if (pedido == PEDE_ARQUIVO && escolha != null) {
            Uri u = r == RESULT_OK && d != null ? d.getData() : null;
            if (u == null && r == RESULT_OK && foto != null && foto.length() > 0) u = Arquivos.de("foto.jpg");
            escolha.onReceiveValue(u == null ? null : new Uri[] { u });
            escolha = null;
        } else if (pedido == PEDE_CONTA) {
            String email = r == RESULT_OK && d != null ? d.getStringExtra(AccountManager.KEY_ACCOUNT_NAME) : null;
            if (email == null) responderConta("", ""); else google.autorizar(email, new Google.Fim() { @Override public void fim(String e, String erro) { responderConta(e, erro); } });
        } else if (pedido == PEDE_DESTINO) {
            final byte[] b = destinoDados;
            final int id = destinoId;
            destinoDados = null;
            final Uri u = r == RESULT_OK && d != null ? d.getData() : null;
            if (u == null || b == null) { js("window.__salvo(" + id + ",false)"); return; }
            // O destino pode ser o Google Drive: fora da linha da tela, para não travar.
            new Thread() { @Override public void run() {
                boolean ok = false;
                try (OutputStream s = getContentResolver().openOutputStream(u)) { s.write(b); ok = true; } catch (Exception e) { Log.e("Prumodraw", "salvar", e); }
                js("window.__salvo(" + id + "," + ok + ")");
            } }.start();
        }
    }

    private void responderConta(String email, String erro) {
        try { responder(contaId, new JSONObject().put("email", email).put("erro", erro)); } catch (JSONException e) { Log.e("Prumodraw", "conta", e); }
    }

    private void responder(int id, JSONObject o) { js("window.__resposta(" + id + "," + o + ")"); }

    /** O que outro app mandou: uma imagem para riscar ou um desenho do Excalidraw. */
    private void entregar() {
        final Intent i = recebido;
        if (!pronto || i == null) return;
        recebido = null;
        final Uri u = Intent.ACTION_SEND.equals(i.getAction()) ? (Uri) i.getParcelableExtra(Intent.EXTRA_STREAM) : Intent.ACTION_VIEW.equals(i.getAction()) ? i.getData() : null;
        if (u == null) return;
        new Thread() { @Override public void run() {
            try {
                String t = getContentResolver().getType(u);
                if (t == null) t = i.getType();
                boolean imagem = t != null && t.startsWith("image/");
                byte[] b = lerTudo(getContentResolver().openInputStream(u));
                JSONObject o = new JSONObject().put("tipo", imagem ? "imagem" : "desenho").put("nome", nome(u, imagem ? "imagem" : "desenho"))
                    .put("dados", imagem ? "data:" + t + ";base64," + Base64.encodeToString(b, Base64.NO_WRAP) : new String(b, StandardCharsets.UTF_8));
                js("window.__receber(" + o + ")");
            } catch (IOException | JSONException | RuntimeException e) { Log.e("Prumodraw", "receber", e); }
        } }.start();
    }

    private String nome(Uri u, String padrao) {
        try (Cursor c = getContentResolver().query(u, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0).replaceAll("\\.(png|jpe?g|webp|gif|heic)$", "");
        } catch (RuntimeException ignored) { }
        return padrao;
    }

    private static byte[] lerTudo(InputStream e) throws IOException {
        if (e == null) throw new IOException("sem conteúdo");
        try (InputStream x = e) {
            ByteArrayOutputStream s = new ByteArrayOutputStream();
            byte[] b = new byte[65536];
            for (int n; (n = x.read(b)) > 0; ) { s.write(b, 0, n); if (s.size() > LIMITE) throw new IOException("arquivo grande demais"); }
            return s.toByteArray();
        }
    }

    // ── o que o núcleo pede (nucleo/src/plataforma.ts) ─────────────────

    private final class Ponte {
        private File arquivo(String n) throws IOException {
            File f = new File(acervo, n);
            if (!f.getCanonicalPath().startsWith(acervo.getCanonicalPath() + File.separator)) throw new IOException("fora do acervo");
            return f;
        }

        @JavascriptInterface public synchronized String ler(String n) {
            try { File f = arquivo(n); return f.isFile() ? new String(lerTudo(new FileInputStream(f)), StandardCharsets.UTF_8) : null; }
            catch (IOException e) { Log.e("Prumodraw", "ler " + n, e); return null; }
        }

        /** Grava ao lado e troca no fim: se o aparelho desligar no meio, fica a versão anterior inteira. */
        @JavascriptInterface public synchronized boolean gravar(String n, String texto) {
            try {
                File f = arquivo(n), novo = new File(f.getPath() + ".novo");
                f.getParentFile().mkdirs();
                try (FileOutputStream s = new FileOutputStream(novo)) { s.write(texto.getBytes(StandardCharsets.UTF_8)); s.getFD().sync(); }
                return novo.renameTo(f);
            } catch (IOException e) { Log.e("Prumodraw", "gravar " + n, e); return false; }
        }

        @JavascriptInterface public synchronized void apagar(String n) {
            try { arquivo(n).delete(); } catch (IOException e) { Log.e("Prumodraw", "apagar " + n, e); }
        }

        @JavascriptInterface public void salvarComo(final int id, final String nome, final String tipo, final String base64) {
            final byte[] b = Base64.decode(base64, Base64.DEFAULT);
            runOnUiThread(new Runnable() { @Override public void run() {
                destinoId = id;
                destinoDados = b;
                // Para .excalidraw e .zip o Android poderia trocar a extensão; o tipo genérico mantém o nome.
                String t = tipo.startsWith("image/") || tipo.equals("application/pdf") ? tipo : "application/octet-stream";
                try { startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(t).putExtra(Intent.EXTRA_TITLE, nome), PEDE_DESTINO); }
                catch (ActivityNotFoundException e) { destinoDados = null; js("window.__salvo(" + id + ",false)"); }
            } });
        }

        @JavascriptInterface public boolean compartilhar(String nome, final String tipo, String base64) {
            try {
                File p = Arquivos.pasta(MainActivity.this);
                File[] velhos = p.listFiles();
                if (velhos != null) for (File f : velhos) if (System.currentTimeMillis() - f.lastModified() > 3600000) f.delete();
                try (FileOutputStream s = new FileOutputStream(new File(p, nome))) { s.write(Base64.decode(base64, Base64.DEFAULT)); }
                final Uri u = Arquivos.de(nome);
                runOnUiThread(new Runnable() { @Override public void run() {
                    Intent i = new Intent(Intent.ACTION_SEND).setType(tipo).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    i.setClipData(ClipData.newRawUri("", u));
                    startActivity(Intent.createChooser(i, "Compartilhar desenho"));
                } });
                return true;
            } catch (IOException e) { Log.e("Prumodraw", "compartilhar", e); return false; }
        }

        @JavascriptInterface public String colarImagem() {
            try {
                ClipboardManager m = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                ClipData c = m.getPrimaryClip();
                for (int k = 0; c != null && k < c.getItemCount(); k++) {
                    Uri u = c.getItemAt(k).getUri();
                    String t = u == null ? null : getContentResolver().getType(u);
                    if (t != null && t.startsWith("image/")) return "data:" + t + ";base64," + Base64.encodeToString(lerTudo(getContentResolver().openInputStream(u)), Base64.NO_WRAP);
                }
            } catch (IOException | RuntimeException e) { Log.e("Prumodraw", "colar", e); }
            return null;
        }

        @JavascriptInterface public void barras(final String cor, final boolean claro) {
            prefs.edit().putString("barra", cor).putBoolean("claro", claro).apply();
            runOnUiThread(new Runnable() { @Override public void run() { pintar(cor, claro); } });
        }

        @JavascriptInterface public String conta() { return google.conta(); }

        @JavascriptInterface public void entrar(final int id) {
            runOnUiThread(new Runnable() { @Override public void run() {
                contaId = id;
                try { startActivityForResult(google.escolherConta(), PEDE_CONTA); }
                catch (ActivityNotFoundException e) { responderConta("", "Este aparelho não tem os serviços do Google."); }
            } });
        }

        @JavascriptInterface public void sair() { google.sair(); }

        @JavascriptInterface public void http(final int id, final String metodo, final String url, final String corpo, final String tipo) {
            rede.execute(new Runnable() { @Override public void run() {
                try { responder(id, google.pedir(metodo, url, corpo, tipo)); } catch (JSONException e) { Log.e("Prumodraw", "http", e); }
            } });
        }

        @JavascriptInterface public void pronto() { runOnUiThread(new Runnable() { @Override public void run() { pronto = true; entregar(); } }); }
    }
}
