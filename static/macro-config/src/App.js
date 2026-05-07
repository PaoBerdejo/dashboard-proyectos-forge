import React, { useEffect, useState } from 'react';
import { view } from '@forge/bridge';

function App() {
  const [jql, setJql] = useState('');

  useEffect(() => {
    view.getContext().then((context) => {
      setJql(context.extension?.config?.jql || '');
    });
  }, []);

  const saveConfig = async () => {
    await view.submit({
      config: {
        jql
      }
    });
  };

  return (
    <div style={{ padding: '16px', fontFamily: 'Segoe UI, sans-serif' }}>
      <h2>Configurar Dashboard</h2>

      <p>Pega el JQL que quieres usar para generar las tarjetas.</p>

      <textarea
        value={jql}
        onChange={(e) => setJql(e.target.value)}
        rows={8}
        style={{
          width: '100%',
          boxSizing: 'border-box',
          padding: '10px',
          fontFamily: 'Consolas, monospace'
        }}
        placeholder='issuetype = Proyecto'
      />

      <button
        onClick={saveConfig}
        style={{
          marginTop: '12px',
          padding: '8px 14px',
          cursor: 'pointer'
        }}
      >
        Guardar
      </button>
    </div>
  );
}

export default App;
