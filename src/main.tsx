document.documentElement.dataset.tema = localStorage.getItem('sahabat_guru_tema') || 'mint';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);
