import {registerSW} from 'virtual:pwa-register';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Registrar Service Worker para operación 100% offline y actualización automática
registerSW({immediate: true});

createRoot(document.getElementById('root')!).render(<App />);
