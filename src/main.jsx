import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';

// Monta a aplicação React dentro da <div id="root"> definida no index.html
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
