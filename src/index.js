// src/index.js - Optimize Edilmiş Versiyon
import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';

// Firebase connection test'i arka plana al
import { testFirebaseConnection } from './firebaseFunctions';

// Uygulama başlarken Firebase'i test et ama bekletme
const initializeApp = async () => {
  // Önce uygulamayı render et
  const root = ReactDOM.createRoot(document.getElementById('root'));
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );

  // Firebase test'i arka planda yap
  try {
    const result = await testFirebaseConnection();
    if (result.success) {
      console.log('🎉 Firebase bağlantısı aktif!');
    } else {
      console.warn('⚠️ Firebase bağlantı sorunu:', result.error);
    }
  } catch (error) {
    console.warn('⚠️ Firebase test hatası:', error);
  }
};

// Uygulamayı hemen başlat
initializeApp();