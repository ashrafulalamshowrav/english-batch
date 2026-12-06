import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { UIProvider } from './ui.jsx';
import './styles.css';

/** Shows the error on screen instead of a blank white page. */
class ErrorBoundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="center-screen">
        <h3>Something went wrong</h3>
        <p className="err" style={{ maxWidth: 420, wordBreak: 'break-word' }}>{String(this.state.error?.message || this.state.error)}</p>
        <button className="b p" onClick={() => window.location.reload()}>Reload</button>
      </div>
    );
  }
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <UIProvider>
        <App />
      </UIProvider>
    </ErrorBoundary>
  </React.StrictMode>
);
