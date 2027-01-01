import { createRoot } from 'react-dom/client';
import '@fontsource/gabriela/latin-400.css';
import './styles/tokens.css';
import { Root } from './app/Root';

createRoot(document.getElementById('root')!).render(<Root />);
