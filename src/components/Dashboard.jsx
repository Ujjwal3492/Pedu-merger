import { Combine, Layers } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const Dashboard = () => {
  const navigate = useNavigate();

  return (
    <div className="dashboard-container">
      <div className="dashboard-header text-center" style={{ marginBottom: '3rem' }}>
        <h1 className="font-bold" style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>
          <span className="text-gradient">Surya PDF Tools</span>
        </h1>
        <p className="text-subtle" style={{ fontSize: '1.1rem' }}>
          Select a tool to begin
        </p>
      </div>

      <div className="dashboard-grid">
        {/* Merge PDF Card */}
        <button 
          className="dashboard-card glass-panel"
          onClick={() => navigate('/merge')}
        >
          <div className="card-icon-wrapper" style={{ background: 'rgba(59, 130, 246, 0.1)', color: 'var(--accent-primary)' }}>
            <Combine size={40} />
          </div>
          <h2 className="font-bold" style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>Merge PDF</h2>
          <p className="text-subtle text-left">
            Combine multiple PDF files, organize them into folders, and automatically generate a beautifully formatted Excel index.
          </p>
        </button>

        {/* Restructure PDF Card */}
        <button 
          className="dashboard-card glass-panel"
          onClick={() => navigate('/restructure')}
        >
          <div className="card-icon-wrapper" style={{ background: 'rgba(139, 92, 246, 0.1)', color: '#8b5cf6' }}>
            <Layers size={40} />
          </div>
          <h2 className="font-bold" style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>Restructure PDF</h2>
          <p className="text-subtle text-left">
            Split, extract, reorder, or manipulate pages within your PDF documents using an advanced interactive visual board.
          </p>
        </button>
      </div>
    </div>
  );
};
