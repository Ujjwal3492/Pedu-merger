import { ArrowRight, Combine, Layers, FileStack, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const tools = [
  {
    title: 'Merge PDF',
    description: 'Collect PDFs from folders, arrange the output order, restore previous runs, and export one combined document.',
    path: '/merge',
    icon: Combine,
    tone: 'blue',
    meta: 'Folder based workflow'
  },
  {
    title: 'Restructure PDF',
    description: 'Open a base PDF, reorder pages, inject other PDFs, preview pages, and download the rebuilt file.',
    path: '/restructure',
    icon: Layers,
    tone: 'violet',
    meta: 'Visual page board'
  }
];

export const Dashboard = () => {
  const navigate = useNavigate();

  return (
    <main className="home-shell">
      <section className="home-header">
        <div>
          <span className="app-kicker">Surya PDF Tools</span>
          <h1>Choose a workspace</h1>
          <p>Fast PDF operations with drag-and-drop ordering, visual previews, and local browser processing.</p>
        </div>
        <div className="home-status" aria-label="Processing status">
          <ShieldCheck size={18} />
          <span>Runs locally in your browser</span>
        </div>
      </section>

      <section className="tool-grid">
        {tools.map(({ title, description, path, icon: Icon, tone, meta }) => (
          <button
            key={path}
            type="button"
            className={`tool-card tool-card-${tone}`}
            onClick={() => navigate(path)}
          >
            <span className="tool-icon">
              <Icon size={26} />
            </span>
            <span className="tool-content">
              <span className="tool-meta">{meta}</span>
              <span className="tool-title">{title}</span>
              <span className="tool-description">{description}</span>
            </span>
            <span className="tool-action" aria-hidden="true">
              <ArrowRight size={20} />
            </span>
          </button>
        ))}
      </section>

      <section className="home-footer-strip">
        <div>
          <FileStack size={18} />
          <span>Drop folders on the merge workspace, or add PDFs inside the restructure board.</span>
        </div>
      </section>
    </main>
  );
};
