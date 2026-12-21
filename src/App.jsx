// ... existing code ...
import React, { useState, useEffect, useMemo } from 'react';
import ReactDOM from 'react-dom/client';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInWithCustomToken,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
} from 'firebase/firestore';
import {
  Feather,
  Star,
  Lock,
  ArrowLeft,
  Plus,
  Edit3,
  Trash2,
  Eye,
  EyeOff,
  Save,
  X,
  Check,
  Image as ImageIcon,
  User,
  BookOpen,
  LogOut,
  Sparkles,
} from 'lucide-react';

// --- INICIALIZAÇÃO DO FIREBASE (COM FALLBACK SEGURO) ---
const firebaseConfig = {
  apiKey: "AIzaSyBKksRuQkZRkxIA2CJXAelUmbkJ26RdqTI",
  authDomain: "meu-eu-poesias.firebaseapp.com",
  projectId: "meu-eu-poesias",
  storageBucket: "meu-eu-poesias.firebasestorage.app",
  messagingSenderId: "991205816820",
  appId: "1:991205816820:web:e4600da4544f0b939661a1"
};

const isFirebaseConfigured = Boolean(
  firebaseConfig &&
    typeof firebaseConfig.apiKey === 'string' &&
    firebaseConfig.apiKey.trim().length > 0
);

let app = null;
let auth = null;
let db = null;

if (isFirebaseConfigured) {
  try {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
  } catch (err) {
    console.warn('Falha ao inicializar o Firebase; usando modo local:', err);
    app = null;
    auth = null;
    db = null;
  }
}

const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';

const DEFAULT_PROFILE = {
  displayName: 'Clara V.',
  bio: 'Escrevo entre o silêncio dos dias nublados e o reflexo úmido da cidade depois da chuva. Este espaço é um abrigo de memórias, ausências e pequenas paisagens transformadas em verso.',
  heroStanza: `Entre ser e não ser,
entre perder e esquecer,
carrego histórias que não puderam florescer,
e sentimentos que ainda insistem em viver.`,
  themeColor: '#2F3845',
  avatarUrl:
    'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=600&q=80',
  heroBgUrl:
    'https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?auto=format&fit=crop&w=1800&q=80',
};

const DEFAULT_POEMS = [
  {
    id: 'poem-1',
    title: 'Depois da Chuva',
    status: 'published',
    publishedDate: '2026-10-14',
    cardImageUrl:
      'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=800&q=80',
    bgImageUrl:
      'https://images.unsplash.com/photo-1515694346937-94d85e41e6f0?auto=format&fit=crop&w=1800&q=80',
    content: `O asfalto guarda o segredo das luzes
que tremem, douradas, na água parada.
Ninguém passa agora pela avenida quieta,
só o vento que seca as folhas caídas.

Há uma paz que nasce depois do temporal,
como se a cidade também chorasse
para enfim poder dormir em silêncio.`,
    createdAt: 1730000001000,
  },
];

function App() {
  const [user, setUser] = useState(null);
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const [currentView, setCurrentView] = useState('home');
  const [selectedPoemId, setSelectedPoemId] = useState(null);
  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  const [poems, setPoems] = useState(DEFAULT_POEMS);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (message) => {
    setToast(message);
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    if (!auth || !db) return;
    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setIsAdminUnlocked(Boolean(currentUser && !currentUser.isAnonymous));
    });
    const poemsColRef = collection(db, 'artifacts', appId, 'public', 'data', 'poems');
    const unsubPoems = onSnapshot(poemsColRef, (snapshot) => {
      if (!snapshot.empty) {
        const list = snapshot.docs.map((d) => ({ ...d.data(), id: d.id }));
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setPoems(list);
      }
      setLoading(false);
    }, () => setLoading(false));
    return () => {
      unsubAuth();
      unsubPoems();
    };
  }, []);

  const publishedPoems = useMemo(
    () => poems.filter((p) => p.status === 'published'),
    [poems]
  );

  const selectedPoem = useMemo(
    () => poems.find((p) => p.id === selectedPoemId) || null,
    [poems, selectedPoemId]
  );

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    if (!auth) {
      setIsAdminUnlocked(true);
      return;
    }
    setLoggingIn(true);
    try {
      await signInWithEmailAndPassword(auth, loginEmail.trim(), loginPassword);
      setIsAdminUnlocked(true);
      setLoginPassword('');
      showToast('Bem-vinda ao Painel do Autor.');
    } catch {
      setLoginError('E-mail ou senha incorretos.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleAdminLogout = async () => {
    try {
      if (auth) await signOut(auth);
    } catch {}
    setIsAdminUnlocked(false);
    setCurrentView('home');
  };

  if (currentView === 'reader' && selectedPoem) {
    return (
      <div className="min-h-screen w-full relative overflow-hidden flex flex-col bg-[#2F3845] text-[#E6E9EC]">
        <div
          className="fixed inset-0 bg-cover bg-center opacity-40"
          style={{ backgroundImage: `url(${selectedPoem.bgImageUrl || profile.heroBgUrl})` }}
        />
        <header className="relative z-10 w-full max-w-4xl mx-auto px-6 py-8 flex items-center justify-between">
          <button
            onClick={() => setCurrentView('home')}
            className="flex items-center gap-2 text-sm cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#D4B47A]" />
            <span>Voltar à vitrine</span>
          </button>
          <span className="text-xs tracking-[0.22em] uppercase opacity-60">meu eu</span>
        </header>
        <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 pb-24">
          <article className="w-full max-w-2xl text-center">
            <h1 className="text-5xl mb-6" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
              {selectedPoem.title}
            </h1>
            <div
              className="text-xl leading-[1.95]"
              style={{ fontFamily: "'Cormorant Garamond', serif", whiteSpace: 'pre-wrap' }}
            >
              {selectedPoem.content}
            </div>
          </article>
        </main>
      </div>
    );
  }

  if (currentView === 'admin') {
    return (
      <div className="min-h-screen w-full bg-[#252D37] text-[#E6E9EC]">
        <header className="border-b border-[#6E7478]/25 bg-[#2F3845]/80 h-16 px-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Feather className="w-5 h-5 text-[#D4B47A]" />
            <span className="text-xl" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
              Painel do Autor
            </span>
          </div>
          <div className="flex items-center gap-4">
            <button onClick={() => setCurrentView('home')} className="text-sm cursor-pointer">
              Ver site público
            </button>
            {isAdminUnlocked && (
              <button onClick={handleAdminLogout} className="cursor-pointer">
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>
        {!isAdminUnlocked ? (
          <main className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-6">
            <form
              onSubmit={handleAdminLogin}
              className="w-full max-w-md bg-[#2F3845]/80 border border-[#6E7478]/25 rounded-2xl p-8 space-y-4"
            >
              <div className="text-center">
                <Lock className="w-6 h-6 text-[#D4B47A] mx-auto mb-3" />
                <h1 className="text-3xl" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
                  Área Privada
                </h1>
              </div>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="seu@email.com"
                className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-sm"
              />
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-sm"
              />
              {loginError && <p className="text-xs text-red-300 text-center">{loginError}</p>}
              <button
                type="submit"
                disabled={loggingIn}
                className="w-full py-3 rounded-xl bg-[#3A453B] border border-[#D4B47A]/45 text-sm cursor-pointer"
              >
                {loggingIn ? 'Entrando...' : 'Entrar no Painel do Autor'}
              </button>
            </form>
          </main>
        ) : (
          <main className="max-w-4xl mx-auto p-8">
            <p className="text-sm text-[#E6E9EC]/80">
              Painel autenticado. Total de poesias: {poems.length}
            </p>
          </main>
        )}
        {toast && (
          <div className="fixed bottom-6 right-6 px-5 py-3 rounded-xl bg-[#2F3845] border border-[#D4B47A]/40 text-sm">
            {toast}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full text-[#E6E9EC]" style={{ backgroundColor: profile.themeColor }}>
      <header className="max-w-6xl mx-auto px-6 py-7 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Star className="w-4 h-4 text-[#D4B47A]" />
          <span className="text-xl" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
            meu eu
          </span>
        </div>
        <button
          onClick={() => setCurrentView('admin')}
          className="text-xs uppercase tracking-widest px-4 py-2 rounded-full border border-[#E6E9EC]/25 cursor-pointer flex items-center gap-2"
        >
          <Lock className="w-3 h-3" />
          Painel do Autor
        </button>
      </header>
      <main className="max-w-6xl mx-auto px-6 py-12">
        <div className="flex items-center gap-6 mb-14">
          <img
            src={profile.avatarUrl}
            alt={profile.displayName}
            className="w-28 h-28 rounded-full object-cover border border-[#E6E9EC]/25"
          />
          <div>
            <h1 className="text-5xl mb-2" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
              {profile.displayName}
            </h1>
            <p className="text-sm text-[#E6E9EC]/85 max-w-xl">{profile.bio}</p>
          </div>
        </div>
        {loading ? (
          <p className="text-sm opacity-60">Reunindo as cartas...</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
            {publishedPoems.map((poem) => (
              <button
                key={poem.id}
                onClick={() => {
                  setSelectedPoemId(poem.id);
                  setCurrentView('reader');
                }}
                className="group text-center cursor-pointer"
              >
                <div className="aspect-[2/3] overflow-hidden rounded-sm border border-[#E6E9EC]/20">
                  <img
                    src={poem.cardImageUrl}
                    alt={poem.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                </div>
                <h2 className="mt-2.5 text-base" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
                  {poem.title}
                </h2>
              </button>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

// Monta a aplicação React dentro da <div id="root"> definida no index.html
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
