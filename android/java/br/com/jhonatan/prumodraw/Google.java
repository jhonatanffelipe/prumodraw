package br.com.jhonatan.prumodraw;

import android.accounts.Account;
import android.accounts.AccountManager;
import android.accounts.AccountManagerCallback;
import android.accounts.AccountManagerFuture;
import android.accounts.OperationCanceledException;
import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.util.Log;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;

/**
 * A conta Google do aparelho. Quem guarda a senha e a autorização é o Android; o app recebe um passe de uma hora
 * que só vale para a pasta que ele criou (drive.file), e nem o núcleo chega a ver esse passe.
 * O Google reconhece o app pelo nome do pacote e pela assinatura: não há chave nem segredo no código.
 */
final class Google {
    private static final String TIPO = "com.google", ESCOPO = "oauth2:https://www.googleapis.com/auth/drive.file";
    private static final String CASA = "https://www.googleapis.com/";

    interface Fim { void fim(String email, String erro); }

    private final Activity tela;
    private final SharedPreferences prefs;

    Google(Activity t, SharedPreferences p) { tela = t; prefs = p; }

    String conta() { return prefs.getString("conta", ""); }

    Intent escolherConta() {
        String c = conta();
        return AccountManager.newChooseAccountIntent(c.isEmpty() ? null : new Account(c, TIPO), null, new String[] { TIPO }, null, null, null, null);
    }

    /** Pede a autorização da conta escolhida; na primeira vez o Google mostra a tela de permissão. */
    void autorizar(final String email, final Fim f) {
        AccountManager.get(tela).getAuthToken(new Account(email, TIPO), ESCOPO, null, tela, new AccountManagerCallback<Bundle>() {
            @Override public void run(AccountManagerFuture<Bundle> r) {
                try {
                    if (r.getResult().getString(AccountManager.KEY_AUTHTOKEN) == null) { f.fim("", "O Google não autorizou o Prumodraw."); return; }
                    prefs.edit().putString("conta", email).apply();
                    f.fim(email, "");
                } catch (OperationCanceledException e) { f.fim("", ""); }
                catch (IOException e) { f.fim("", "Sem internet. Tente de novo."); }
                catch (Exception e) { Log.e("Prumodraw", "autorizar", e); f.fim("", "O Google não reconheceu o app: " + e.getMessage()); }
            }
        }, null);
    }

    void sair() {
        final String c = conta();
        prefs.edit().remove("conta").apply();
        if (!c.isEmpty()) new Thread() { @Override public void run() { try { esquecer(passe(c)); } catch (Exception ignored) { } } }.start();
    }

    private void esquecer(String passe) { if (passe != null) AccountManager.get(tela).invalidateAuthToken(TIPO, passe); }

    /** Null se a pessoa precisar entrar de novo. */
    private String passe(String email) throws Exception {
        return AccountManager.get(tela).getAuthToken(new Account(email, TIPO), ESCOPO, null, false, null, null).getResult(40, TimeUnit.SECONDS).getString(AccountManager.KEY_AUTHTOKEN);
    }

    JSONObject pedir(String metodo, String url, String corpo, String tipo) throws JSONException {
        JSONObject o = new JSONObject().put("status", 0).put("corpo", "").put("local", "");
        String c = conta();
        if (c.isEmpty()) return o.put("status", 401);
        if (!url.startsWith(CASA)) return o.put("status", 400);
        try {
            for (int vez = 0; ; vez++) {
                String p = passe(c);
                if (p == null) return o.put("status", 401);
                int s = uma(metodo, url, corpo, tipo, p, o);
                if (s != 401 || vez > 0) return o.put("status", s);
                esquecer(p); // venceu: o Android busca outro
            }
        } catch (IOException | OperationCanceledException e) { Log.w("Prumodraw", metodo + " " + e); return o.put("status", 0); }
        catch (Exception e) { Log.e("Prumodraw", "pedir", e); return o.put("status", 401); }
    }

    private static int uma(String metodo, String url, String corpo, String tipo, String passe, JSONObject o) throws IOException, JSONException {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        try {
            h.setRequestMethod(metodo);
            h.setInstanceFollowRedirects(false);
            h.setConnectTimeout(20000);
            h.setReadTimeout(60000);
            h.setRequestProperty("Authorization", "Bearer " + passe);
            if (corpo != null) {
                byte[] b = corpo.getBytes(StandardCharsets.UTF_8);
                h.setDoOutput(true);
                h.setFixedLengthStreamingMode(b.length);
                h.setRequestProperty("Content-Type", tipo);
                try (OutputStream s = h.getOutputStream()) { s.write(b); }
            }
            int s = h.getResponseCode();
            String l = h.getHeaderField("Location");
            InputStream e = s < 400 ? h.getInputStream() : h.getErrorStream();
            ByteArrayOutputStream r = new ByteArrayOutputStream();
            if (e != null) try (InputStream x = e) { byte[] b = new byte[65536]; for (int n; (n = x.read(b)) > 0; ) r.write(b, 0, n); }
            o.put("corpo", new String(r.toByteArray(), StandardCharsets.UTF_8)).put("local", l == null ? "" : l);
            return s;
        } finally { h.disconnect(); }
    }
}
