import { createRoot } from 'react-dom/client';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/fraunces/latin-600.css';
import './styles/tokens.css';
import { App } from './app/App';

createRoot(document.getElementById('root')!).render(<App />);
