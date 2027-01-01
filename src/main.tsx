import { createRoot } from 'react-dom/client';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/fraunces/latin-600.css';
import './styles/tokens.css';
import { Root } from './app/Root';

createRoot(document.getElementById('root')!).render(<Root />);
