import React, { useState, useEffect, useMemo } from 'react';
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
  Upload,
  User,
  BookOpen,
  LogOut,
  Sparkles,
} from 'lucide-react';

// --- INICIALIZAÇÃO DO FIREBASE (COM FALLBACK SEGURO) ---
const firebaseConfig = {
  apiKey: 'AIzaSyBKksRuQkZRkxIA2CJXAelUmbkJ26RdqTI',
  authDomain: 'meu-eu-poesias.firebaseapp.com',
  projectId: 'meu-eu-poesias',
  storageBucket: 'meu-eu-poesias.firebasestorage.app',
  messagingSenderId: '991205816820',
  appId: '1:991205816820:web:e4600da4544f0b939661a1',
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
    views: 0,
  },
];

export default function App() {
  const [user, setUser] = useState(null);
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [currentView, setCurrentView] = useState('home');
  const [selectedPoemId, setSelectedPoemId] = useState(null);

  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  const [poems, setPoems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [profileLoaded, setProfileLoaded] = useState(false);

  const [toast, setToast] = useState(null);
  const [poemToDelete, setPoemToDelete] = useState(null);

  // Estado da caixinha clicável de avaliação (1 a 5 estrelas)
  const [ratingStats, setRatingStats] = useState({ count: 0, sum: 0 });
  const [userRating, setUserRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [submittingRating, setSubmittingRating] = useState(false);
  const [ratingOpen, setRatingOpen] = useState(true);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const averageRating = useMemo(() => {
    if (!ratingStats.count) return '0.0';
    return (ratingStats.sum / ratingStats.count).toFixed(1);
  }, [ratingStats]);

  const [adminTab, setAdminTab] = useState('poems');
  const [profileForm, setProfileForm] = useState(DEFAULT_PROFILE);
  const [editingPoem, setEditingPoem] = useState(null);
  const [poemForm, setPoemForm] = useState({
    title: '',
    content: '',
    cardImageUrl: '',
    bgImageUrl: '',
    status: 'draft',
    publishedDate: '',
  });
  const [saving, setSaving] = useState(false);

  const compressImageFile = (file, maxWidth = 1280, quality = 0.78) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Falha ao ler a imagem.'));
      reader.onload = (event) => {
        const img = new Image();
        img.onerror = () => reject(new Error('Arquivo de imagem inválido.'));
        img.onload = () => {
          let { width, height } = img;
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = event.target.result;
      };
      reader.readAsDataURL(file);
    });

  const handleGalleryImage = async (e, onLoaded, maxWidth = 1280) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Selecione um arquivo de imagem válido.', 'error');
      return;
    }
    try {
      const dataUrl = await compressImageFile(file, maxWidth, 0.78);
      onLoaded(dataUrl);
      showToast('Imagem carregada da galeria.');
    } catch (err) {
      console.error('Erro ao processar imagem:', err);
      showToast('Não foi possível carregar a imagem.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const formatPoemDate = (dateStr) => {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const date = new Date(
      Number(parts[0]),
      Number(parts[1]) - 1,
      Number(parts[2])
    );
    return date.toLocaleDateString('pt-BR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  useEffect(() => {
    const link = document.createElement('link');
    link.href =
      'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400&family=Inter:wght@300;400;500&display=swap';
    link.rel = 'stylesheet';
    document.head.appendChild(link);
    return () => {
      if (document.head.contains(link)) {
        document.head.removeChild(link);
      }
    };
  }, []);

  useEffect(() => {
    if (!auth || !db) {
      setPoems(DEFAULT_POEMS);
      setLoading(false);
      setProfileLoaded(true);
      return;
    }

    if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
      signInWithCustomToken(auth, __initial_auth_token).catch((err) => {
        console.warn('Token customizado não utilizado:', err);
      });
    }

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (currentUser && !currentUser.isAnonymous) {
        setIsAdminUnlocked(true);
      } else {
        setIsAdminUnlocked(false);
      }
    });
    return () => unsubscribe();
  }, []);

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
    } catch (err) {
      console.error('Erro ao fazer login:', err);
      setLoginError('E-mail ou senha incorretos.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleAdminLogout = async () => {
    try {
      if (auth) await signOut(auth);
    } catch (err) {
      console.error('Erro ao sair:', err);
    }
    setIsAdminUnlocked(false);
    setCurrentView('home');
  };

  useEffect(() => {
    if (!db) return;

    const profileRef = doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'profile');
    const poemsColRef = collection(db, 'artifacts', appId, 'public', 'data', 'poems');
    const ratingRef = doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'rating');

    const unsubProfile = onSnapshot(
      profileRef,
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          setProfile(data);
          setProfileForm(data);
        }
        setProfileLoaded(true);
      },
      () => setProfileLoaded(true)
    );

    const unsubPoems = onSnapshot(
      poemsColRef,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ ...d.data(), id: d.id }));
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setPoems(list.length ? list : DEFAULT_POEMS);
        setLoading(false);
      },
      () => {
        setPoems(DEFAULT_POEMS);
        setLoading(false);
      }
    );

    const unsubRating = onSnapshot(
      ratingRef,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setRatingStats({ count: Number(d.count || 0), sum: Number(d.sum || 0) });
        }
      },
      () => {}
    );

    return () => {
      unsubProfile();
      unsubPoems();
      unsubRating();
    };
  }, []);

  const handleRateSite = async (starValue) => {
    if (submittingRating) return;
    setSubmittingRating(true);
    const previousRating = userRating;
    const nextCount = previousRating > 0 ? ratingStats.count : ratingStats.count + 1;
    const nextSum = ratingStats.sum - previousRating + starValue;

    setUserRating(starValue);
    setRatingStats({ count: nextCount, sum: nextSum });

    if (db) {
      try {
        const ratingRef = doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'rating');
        await setDoc(ratingRef, { count: nextCount, sum: nextSum }, { merge: true });
      } catch (err) {
        console.warn('Avaliação mantida em memória:', err);
      }
    }

    showToast(`Obrigado! Você avaliou com ${starValue} ${starValue === 1 ? 'estrela' : 'estrelas'}.`);
    setSubmittingRating(false);
  };

  const publishedPoems = useMemo(() => poems.filter((p) => p.status === 'published'), [poems]);
  const selectedPoem = useMemo(() => poems.find((p) => p.id === selectedPoemId) || null, [poems, selectedPoemId]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const nextProfile = {
      displayName: profileForm.displayName.trim() || 'Autor',
      bio: profileForm.bio,
      heroStanza: profileForm.heroStanza ?? DEFAULT_PROFILE.heroStanza,
      themeColor: profileForm.themeColor || DEFAULT_PROFILE.themeColor,
      avatarUrl: profileForm.avatarUrl.trim() || DEFAULT_PROFILE.avatarUrl,
      heroBgUrl: profileForm.heroBgUrl.trim() || DEFAULT_PROFILE.heroBgUrl,
    };

    setProfile(nextProfile);
    setProfileForm(nextProfile);

    if (!user || !db) {
      showToast('Perfil atualizado (modo demonstração).');
      return;
    }

    setSaving(true);
    try {
      const profileRef = doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'profile');
      await setDoc(profileRef, nextProfile);
      showToast('Perfil atualizado com sucesso.');
    } catch (err) {
      console.error('Erro ao salvar perfil:', err);
      showToast('Não foi possível salvar o perfil.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openNewPoem = () => {
    const today = new Date().toISOString().split('T')[0];
    setPoemForm({
      title: '',
      content: '',
      cardImageUrl: DEFAULT_POEMS[0].cardImageUrl,
      bgImageUrl: DEFAULT_POEMS[0].bgImageUrl,
      status: 'draft',
      publishedDate: today,
    });
    setEditingPoem('new');
  };

  const openEditPoem = (poem) => {
    setPoemForm({
      title: poem.title || '',
      content: poem.content || '',
      cardImageUrl: poem.cardImageUrl || '',
      bgImageUrl: poem.bgImageUrl || '',
      status: poem.status || 'draft',
      publishedDate: poem.publishedDate || '',
    });
    setEditingPoem(poem);
  };

  const handleSavePoem = async (e) => {
    e.preventDefault();
    if (!poemForm.title.trim()) {
      showToast('O título da poesia é obrigatório.', 'error');
      return;
    }

    if (!user || !db) {
      if (editingPoem === 'new') {
        setPoems((prev) => [
          { ...poemForm, id: `local-${Date.now()}`, title: poemForm.title.trim(), createdAt: Date.now() },
          ...prev,
        ]);
      } else {
        setPoems((prev) =>
          prev.map((p) => (p.id === editingPoem.id ? { ...p, ...poemForm, title: poemForm.title.trim() } : p))
        );
      }
      setEditingPoem(null);
      showToast('Poesia salva.');
      return;
    }

    setSaving(true);
    try {
      const poemsColRef = collection(db, 'artifacts', appId, 'public', 'data', 'poems');
      if (editingPoem === 'new') {
        await addDoc(poemsColRef, { ...poemForm, title: poemForm.title.trim(), createdAt: Date.now() });
      } else {
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'poems', editingPoem.id), {
          ...poemForm,
          title: poemForm.title.trim(),
        });
      }
      setEditingPoem(null);
      showToast('Poesia salva.');
    } catch (err) {
      console.error('Erro ao salvar poesia:', err);
      showToast('Erro ao salvar a poesia.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (poem) => {
    const nextStatus = poem.status === 'published' ? 'draft' : 'published';
    setPoems((prev) => prev.map((p) => (p.id === poem.id ? { ...p, status: nextStatus } : p)));
    if (user && db) {
      try {
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'poems', poem.id), { status: nextStatus });
      } catch (err) {
        console.error('Erro ao atualizar status:', err);
      }
    }
    showToast(nextStatus === 'published' ? 'Poesia publicada.' : 'Movida para rascunhos.');
  };

  const confirmDeletePoem = async () => {
    if (!poemToDelete) return;
    setPoems((prev) => prev.filter((p) => p.id !== poemToDelete.id));
    if (user && db) {
      try {
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'poems', poemToDelete.id));
      } catch (err) {
        console.error('Erro ao excluir poesia:', err);
      }
    }
    setPoemToDelete(null);
    showToast('Poesia excluída.');
  };

  const openPoemReader = async (poem) => {
    setSelectedPoemId(poem.id);
    setCurrentView('reader');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const nextViews = (poem.views || 0) + 1;
    setPoems((prev) => prev.map((p) => (p.id === poem.id ? { ...p, views: nextViews } : p)));
    if (user && db) {
      try {
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'poems', poem.id), { views: nextViews });
      } catch (err) {
        console.error('Erro ao registrar visualização:', err);
      }
    }
  };

  if (currentView === 'reader' && selectedPoem) {
    return (
      <div className="min-h-screen w-full relative overflow-hidden flex flex-col" style={{ backgroundColor: '#2F3845', color: '#E6E9EC' }}>
        <div
          className="fixed inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${selectedPoem.bgImageUrl || profile.heroBgUrl})` }}
        />
        <div
          className="fixed inset-0"
          style={{ background: 'linear-gradient(180deg, rgba(47,56,69,0.55) 0%, rgba(35,43,52,0.72) 100%)' }}
        />
        <header className="relative z-10 w-full max-w-4xl mx-auto px-6 py-8 flex items-center justify-between">
          <button onClick={() => setCurrentView('home')} className="flex items-center gap-2 text-sm cursor-pointer">
            <ArrowLeft className="w-4 h-4 text-[#D4B47A]" />
            <span>Voltar à vitrine</span>
          </button>
          <span className="text-xs tracking-[0.22em] uppercase opacity-60">meu eu</span>
        </header>
        <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 pt-6 pb-24">
          <article className="w-full max-w-2xl text-center">
            <h1 className="text-4xl sm:text-5xl font-normal mb-3" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
              {selectedPoem.title}
            </h1>
            {selectedPoem.publishedDate && (
              <p className="text-xs tracking-[0.2em] uppercase opacity-60 mb-8">{formatPoemDate(selectedPoem.publishedDate)}</p>
            )}
            <div className="text-lg sm:text-xl leading-[1.95]" style={{ fontFamily: "'Cormorant Garamond', serif", whiteSpace: 'pre-wrap' }}>
              {selectedPoem.content}
            </div>
          </article>
        </main>
      </div>
    );
  }

  if (currentView === 'admin') {
    return (
      <div className="min-h-screen w-full" style={{ backgroundColor: '#252D37', color: '#E6E9EC' }}>
        <header className="border-b border-[#6E7478]/25 bg-[#2F3845]/80 sticky top-0 z-30">
          <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Feather className="w-5 h-5 text-[#D4B47A]" />
              <span className="text-xl" style={{ fontFamily: "'Cormorant Garamond', serif" }}>Painel do Autor</span>
            </div>
            <div className="flex items-center gap-4">
              <button onClick={() => setCurrentView('home')} className="text-sm flex items-center gap-1.5 cursor-pointer">
                <ArrowLeft className="w-4 h-4" /> Ver site público
              </button>
              {isAdminUnlocked && (
                <button onClick={handleAdminLogout} className="text-xs opacity-70 cursor-pointer">
                  <LogOut className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </header>

        {!isAdminUnlocked ? (
          <main className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-6 py-12">
            <form onSubmit={handleAdminLogin} className="w-full max-w-md bg-[#2F3845]/80 border border-[#6E7478]/25 rounded-2xl p-8 space-y-4">
              <div className="text-center mb-4">
                <Lock className="w-6 h-6 text-[#D4B47A] mx-auto mb-2" />
                <h1 className="text-3xl" style={{ fontFamily: "'Cormorant Garamond', serif" }}>Área Privada</h1>
              </div>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-sm"
                placeholder="seu@email.com"
              />
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-sm"
                placeholder="••••••••"
              />
              {loginError && <p className="text-xs text-red-300 text-center">{loginError}</p>}
              <button
                type="submit"
                disabled={loggingIn}
                className="w-full py-3 rounded-xl text-sm font-medium bg-[#3A453B] border border-[#D4B47A]/45 cursor-pointer flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4 text-[#D4B47A]" />
                {loggingIn ? 'Entrando...' : 'Entrar no Painel do Autor'}
              </button>
            </form>
          </main>
        ) : (
          <main className="max-w-6xl mx-auto px-5 py-8">
            <div className="flex items-center gap-2 border-b border-[#6E7478]/25 mb-8">
              <button
                onClick={() => { setAdminTab('poems'); setEditingPoem(null); }}
                className={`px-4 py-3 text-sm flex items-center gap-2 border-b-2 cursor-pointer ${adminTab === 'poems' ? 'border-[#D4B47A]' : 'border-transparent opacity-60'}`}
              >
                <BookOpen className="w-4 h-4" /> Poesias ({poems.length})
              </button>
              <button
                onClick={() => setAdminTab('profile')}
                className={`px-4 py-3 text-sm flex items-center gap-2 border-b-2 cursor-pointer ${adminTab === 'profile' ? 'border-[#D4B47A]' : 'border-transparent opacity-60'}`}
              >
                <User className="w-4 h-4" /> Perfil e Paisagem
              </button>
            </div>

            {adminTab === 'profile' && (
              <form onSubmit={handleSaveProfile} className="max-w-2xl bg-[#2F3845]/75 border border-[#6E7478]/25 rounded-2xl p-6 space-y-5">
                <input
                  type="text"
                  value={profileForm.displayName}
                  onChange={(e) => setProfileForm({ ...profileForm, displayName: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-sm"
                  placeholder="Nome"
                />
                <textarea
                  rows={3}
                  value={profileForm.bio}
                  onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-sm"
                  placeholder="Biografia"
                />
                <div className="flex items-center gap-4">
                  <img src={profileForm.avatarUrl} alt="Avatar" className="w-14 h-14 rounded-full object-cover" />
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#252D37] border border-[#6E7478]/45 text-sm cursor-pointer">
                    <Upload className="w-4 h-4 text-[#D4B47A]" /> Escolher da galeria
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleGalleryImage(e, (url) => setProfileForm({ ...profileForm, avatarUrl: url }), 500)} />
                  </label>
                </div>
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm bg-[#3A453B] border border-[#D4B47A]/45 cursor-pointer">
                  <Save className="w-4 h-4 text-[#D4B47A]" /> {saving ? 'Salvando...' : 'Salvar alterações'}
                </button>
              </form>
            )}

            {adminTab === 'poems' && editingPoem && (
              <form onSubmit={handleSavePoem} className="bg-[#2F3845]/80 border border-[#6E7478]/25 rounded-2xl p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
                    {editingPoem === 'new' ? 'Nova Poesia' : 'Editar Poesia'}
                  </h2>
                  <button type="button" onClick={() => setEditingPoem(null)} className="cursor-pointer"><X className="w-5 h-5" /></button>
                </div>
                <input
                  type="text"
                  required
                  value={poemForm.title}
                  onChange={(e) => setPoemForm({ ...poemForm, title: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-sm"
                  placeholder="Título"
                />
                <select
                  value={poemForm.status}
                  onChange={(e) => setPoemForm({ ...poemForm, status: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-sm"
                >
                  <option value="draft">Rascunho</option>
                  <option value="published">Publicado</option>
                </select>
                <textarea
                  rows={8}
                  value={poemForm.content}
                  onChange={(e) => setPoemForm({ ...poemForm, content: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-sm"
                  placeholder="Escreva a poesia..."
                />
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm bg-[#3A453B] border border-[#D4B47A]/45 cursor-pointer">
                  <Check className="w-4 h-4 text-[#D4B47A]" /> {saving ? 'Salvando...' : 'Salvar poesia'}
                </button>
              </form>
            )}

            {adminTab === 'poems' && !editingPoem && (
              <div>
                <div className="flex justify-end mb-6">
                  <button onClick={openNewPoem} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm bg-[#3A453B] border border-[#D4B47A]/45 cursor-pointer">
                    <Plus className="w-4 h-4 text-[#D4B47A]" /> Nova poesia
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {poems.map((poem) => (
                    <div key={poem.id} className="p-4 rounded-xl bg-[#2F3845]/75 border border-[#6E7478]/25 flex flex-col justify-between gap-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xl" style={{ fontFamily: "'Cormorant Garamond', serif" }}>{poem.title}</h3>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-[#252D37]">{poem.status}</span>
                      </div>
                      <div className="flex items-center gap-3 text-xs">
                        <button onClick={() => openEditPoem(poem)} className="flex items-center gap-1 cursor-pointer"><Edit3 className="w-3.5 h-3.5" /> Editar</button>
                        <button onClick={() => handleToggleStatus(poem)} className="flex items-center gap-1 cursor-pointer">
                          {poem.status === 'published' ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          {poem.status === 'published' ? 'Despublicar' : 'Publicar'}
                        </button>
                        <button onClick={() => setPoemToDelete(poem)} className="flex items-center gap-1 text-red-300 ml-auto cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" /> Excluir
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </main>
        )}

        {poemToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-[#2F3845] border border-[#6E7478]/40 rounded-2xl p-6 max-w-sm w-full">
              <h3 className="text-xl mb-2">Excluir "{poemToDelete.title}"?</h3>
              <div className="flex justify-end gap-3 mt-4">
                <button onClick={() => setPoemToDelete(null)} className="px-4 py-2 text-sm cursor-pointer">Cancelar</button>
                <button onClick={confirmDeletePoem} className="px-4 py-2 rounded-lg text-sm bg-red-900/60 cursor-pointer">Excluir</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const pageBgColor = profile.themeColor || '#2F3845';

  if (!profileLoaded) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center" style={{ backgroundColor: '#2F3845', color: '#E6E9EC' }}>
        <p className="text-lg tracking-widest opacity-60 animate-pulse">meu eu...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full transition-colors duration-500" style={{ backgroundColor: pageBgColor, color: '#E6E9EC' }}>
      <section className="relative min-h-[78vh] w-full flex flex-col justify-between overflow-hidden">
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${profile.heroBgUrl})` }} />
        <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, rgba(20,25,30,0.18) 0%, rgba(20,25,30,0.28) 58%, ${pageBgColor} 100%)` }} />

        <header className="relative z-10 w-full max-w-6xl mx-auto px-6 py-7 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Star className="w-4 h-4 text-[#D4B47A]" />
            <span className="text-xl" style={{ fontFamily: "'Cormorant Garamond', serif" }}>meu eu</span>
          </div>
          <button
            onClick={() => setCurrentView('admin')}
            className="text-xs tracking-widest uppercase px-4 py-2 rounded-full border border-[#E6E9EC]/25 bg-[#2F3845]/40 cursor-pointer flex items-center gap-2"
          >
            <Lock className="w-3 h-3" /> Painel do Autor
          </button>
        </header>

        <div className="relative z-10 w-full max-w-5xl mx-auto px-6 py-14 flex items-center gap-6">
          <img src={profile.avatarUrl} alt={profile.displayName} className="w-28 h-28 rounded-full object-cover border border-[#E6E9EC]/25 flex-shrink-0" />
          <div>
            <h1 className="text-4xl sm:text-5xl mb-2" style={{ fontFamily: "'Cormorant Garamond', serif" }}>{profile.displayName}</h1>
            <p className="text-sm sm:text-base opacity-90 max-w-xl">{profile.bio}</p>
          </div>
        </div>
      </section>

      <main className="w-full py-16 px-6">
        <div className="max-w-6xl mx-auto">
          {loading ? (
            <div className="text-center py-16 text-sm opacity-60">Reunindo as cartas...</div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-6">
              {publishedPoems.map((poem) => (
                <button key={poem.id} onClick={() => openPoemReader(poem)} className="group text-center cursor-pointer flex flex-col items-center">
                  <div className="w-full max-w-[160px] aspect-[2/3] overflow-hidden rounded-sm border border-[#E6E9EC]/20 p-1 bg-[#262E39]/70">
                    <img src={poem.cardImageUrl} alt={poem.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  </div>
                  <h2 className="mt-2.5 text-base" style={{ fontFamily: "'Cormorant Garamond', serif" }}>{poem.title}</h2>
                </button>
              ))}
            </div>
          )}
        </div>
      </main>

      <footer className="py-12 px-6 text-center border-t border-[#6E7478]/20 space-y-6">
        <div className="max-w-md mx-auto rounded-2xl bg-[#262E39]/75 border border-[#6E7478]/30 overflow-hidden">
          <button
            type="button"
            onClick={() => setRatingOpen((prev) => !prev)}
            aria-expanded={ratingOpen}
            className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#2F3845]/60 transition-colors"
          >
            <span className="flex items-center gap-2">
              <Star className="w-4 h-4 text-[#D4B47A]" style={{ fill: userRating > 0 ? '#D4B47A' : 'transparent' }} />
              <span className="text-lg" style={{ fontFamily: "'Cormorant Garamond', serif" }}>Avalie este universo poético</span>
            </span>
            <span className="text-xs text-[#D4B47A]">
              {ratingStats.count > 0 ? `${averageRating} ★` : ratingOpen ? 'Fechar' : 'Avaliar'}
            </span>
          </button>

          {ratingOpen && (
            <div className="px-5 pb-4 pt-2 border-t border-[#6E7478]/20">
              <div className="flex items-center justify-center gap-2 my-2" role="radiogroup" aria-label="Avaliação de 1 a 5 estrelas">
                {[1, 2, 3, 4, 5].map((starValue) => {
                  const activeValue = hoverRating || userRating;
                  const isFilled = starValue <= activeValue;
                  return (
                    <button
                      key={starValue}
                      type="button"
                      disabled={submittingRating}
                      onMouseEnter={() => setHoverRating(starValue)}
                      onMouseLeave={() => setHoverRating(0)}
                      onClick={() => handleRateSite(starValue)}
                      aria-label={`Avaliar com ${starValue} estrelas`}
                      className="p-2 rounded-xl bg-[#2F3845]/60 hover:bg-[#3A453B]/80 active:scale-95 cursor-pointer transition-all disabled:opacity-50"
                    >
                      <Star
                        className="w-6 h-6"
                        style={{ color: '#D4B47A', fill: isFilled ? '#D4B47A' : 'transparent' }}
                      />
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-[#E6E9EC]/75">
                {ratingStats.count > 0
                  ? `Média ${averageRating} / 5 (${ratingStats.count} ${ratingStats.count === 1 ? 'avaliação' : 'avaliações'})`
                  : 'Toque em uma estrela para avaliar'}
                {userRating > 0 ? ` • Sua nota: ${userRating}★` : ''}
              </p>
            </div>
          )}
        </div>

        <p className="text-sm text-[#E6E9EC]/45" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
          © {new Date().getFullYear()} {profile.displayName} — Universo Poético
        </p>
      </footer>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-5 py-3 rounded-xl bg-[#2F3845] border border-[#D4B47A]/40 text-sm text-[#E6E9EC] shadow-xl">
          {toast.message}
        </div>
      )}
    </div>
  );
}
