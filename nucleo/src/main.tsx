import { createRoot } from 'react-dom/client';
import '@excalidraw/estilo.css';
import './estilo.css';
import { App } from './App';
import { carregar } from './acervo';
import { comecar } from './sincronia';

carregar().then(() => { createRoot(document.getElementById('raiz')!).render(<App />); comecar(); });
