import { createRoot } from 'react-dom/client'
import { Panel } from './Panel.tsx'

createRoot(document.querySelector('#panel')!).render(<Panel />)
