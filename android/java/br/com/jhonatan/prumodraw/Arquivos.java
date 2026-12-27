package br.com.jhonatan.prumodraw;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import android.webkit.MimeTypeMap;

import java.io.File;
import java.io.FileNotFoundException;

/** Empresta a outros apps, um por vez, só o que está na pasta de saída (cache/saida). */
public final class Arquivos extends ContentProvider {
    static File pasta(Context c) { File f = new File(c.getCacheDir(), "saida"); f.mkdirs(); return f; }

    static Uri de(String nome) { return new Uri.Builder().scheme("content").authority("br.com.jhonatan.prumodraw.arquivos").appendPath(nome).build(); }

    private File arquivo(Uri u) throws FileNotFoundException {
        String n = u.getLastPathSegment();
        if (n == null || n.contains("/") || n.startsWith(".")) throw new FileNotFoundException();
        return new File(pasta(getContext()), n);
    }

    @Override public boolean onCreate() { return true; }

    @Override public ParcelFileDescriptor openFile(Uri u, String modo) throws FileNotFoundException {
        return ParcelFileDescriptor.open(arquivo(u), ParcelFileDescriptor.parseMode(modo));
    }

    @Override public Cursor query(Uri u, String[] colunas, String s, String[] a, String o) {
        try {
            File f = arquivo(u);
            if (colunas == null) colunas = new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE };
            Object[] v = new Object[colunas.length];
            for (int i = 0; i < v.length; i++) v[i] = OpenableColumns.DISPLAY_NAME.equals(colunas[i]) ? f.getName() : OpenableColumns.SIZE.equals(colunas[i]) ? (Object) f.length() : null;
            MatrixCursor c = new MatrixCursor(colunas, 1);
            c.addRow(v);
            return c;
        } catch (FileNotFoundException e) { return null; }
    }

    @Override public String getType(Uri u) {
        String n = String.valueOf(u.getLastPathSegment()), t = MimeTypeMap.getSingleton().getMimeTypeFromExtension(n.substring(n.lastIndexOf('.') + 1).toLowerCase());
        return t != null ? t : "application/octet-stream";
    }

    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
