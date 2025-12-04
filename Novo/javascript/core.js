// core.js - Base Firebase compartilhada para todo o sistema
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";
import { initializeAppCheck, ReCaptchaV3Provider } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app-check.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-auth.js";
import { GoogleGenerativeAI } from "https://esm.run/@google/generative-ai";

const firebaseConfig = {
  apiKey: "AIzaSyBycnpeGWw-ecRDXLxdOr_NAMhfQzLWwp4",
  authDomain: "aqua-flux.firebaseapp.com",
  databaseURL: "https://aqua-flux-default-rtdb.firebaseio.com",
  projectId: "aqua-flux",
  storageBucket: "aqua-flux.firebasestorage.app",
  messagingSenderId: "188013221293",
  appId: "1:188013221293:web:c98dc4ef68966f95677d24",
  measurementId: "G-1651EB8ML3"
};

// Inicializar Firebase apenas uma vez
const app = initializeApp(firebaseConfig);

// Inicializar App Check
try {
  const appCheck = initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider('6LdmsvsrAAAAAKsOGim9zoPQxWCs6GxdEupSHelo'),
    isTokenAutoRefreshEnabled: true
  });
} catch (err) {
  console.warn('AppCheck não inicializado:', err);
}

const database = getDatabase(app);
const auth = getAuth(app);

// Gemini AI
const GEMINI_API_KEY = 'AIzaSyDTDGb5kHolM0fqU6wWjQNX4Adf-ycfSw0';
const ai = new GoogleGenerativeAI(GEMINI_API_KEY);

// API Meteorológica
const WEATHER_API_KEY = "96a17bd792e1581c45bea4fd2ed75ce0";

// Função para obter usuário logado
function getCurrentUser() {
  try {
    const data = localStorage.getItem('aquaflux_user_data');
    return data ? JSON.parse(data) : null;
  } catch {
    return null;
  }
}

// Função para logout
function logout() {
  localStorage.removeItem('aquaflux_user_data');
  window.location.href = 'login.html';
}

// Função para mostrar mensagens
function showMessage(text, type = 'success') {
  const container = document.getElementById('messageContainer');
  if (!container) {
    console.log(`[${type.toUpperCase()}] ${text}`);
    return;
  }
  const msg = document.createElement('div');
  msg.className = `message ${type}`;
  msg.innerHTML = `<span class="message-icon">${type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ'}</span><span class="message-text">${text}</span>`;
  container.appendChild(msg);
  setTimeout(() => msg.remove(), 4000);
}

export { 
  app, 
  database, 
  auth, 
  ai,
  GEMINI_API_KEY,
  WEATHER_API_KEY,
  getCurrentUser, 
  logout, 
  showMessage 
};
