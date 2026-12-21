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
  Palette,
  Type,
  Sliders,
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
  textColor: '#E6E9EC',
  accentColor: '#D4B47A',
  fontFamily: 'cormorant', // 'cormorant' | 'inter'
  heroOverlayOpacity: 0.28,
  readerOverlayOpacity: 0.8,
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
  // Autenticação e estado do painel
  const [user, setUser] = useState(null);
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Navegação principal
  const [currentView, setCurrentView] = useState('home'); // 'home' | 'reader' | 'admin'
  const [selectedPoemId, setSelectedPoemId] = useState(null);

  // Dados principais
  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  const [poems, setPoems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [profileLoaded, setProfileLoaded] = useState(false);

  // Feedback e confirmação
  const [toast, setToast] = useState(null);
  const [poemToDelete, setPoemToDelete] = useState(null);

  // Avaliação por estrelas (1 a 5)
  const [ratingStats, setRatingStats] = useState({ count: 0, sum: 0 });
  const [userRating, setUserRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [submittingRating, setSubmittingRating] = useState(false);
  const [ratingOpen, setRatingOpen] = useState(true);

  // Formulários do Painel do Autor
  const [adminTab, setAdminTab] = useState('poems'); // 'poems' | 'profile'
  const [profileForm, setProfileForm] = useState(DEFAULT_PROFILE);
  const [editingPoem, setEditingPoem] = useState(null);
  const [uploadingPoemImage, setUploadingPoemImage] = useState(null); // 'card' | 'bg' | null
  const [poemForm, setPoemForm] = useState({
    title: '',
    content: '',
    cardImageUrl: '',
    bgImageUrl: '',
    status: 'draft',
    publishedDate: '',
    fontFamily: 'inherit',
    bgColor: '',
    textColor: '',
    overlayOpacity: '',
  });
  const [saving, setSaving] = useState(false);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const averageRating = useMemo(() => {
    if (!ratingStats.count) return '0.0';
    return (ratingStats.sum / ratingStats.count).toFixed(1);
  }, [ratingStats]);

  // Redimensiona e comprime imagens da galeria para manter documentos leves no Firestore
  const compressImageFile = (file, maxWidth = 1280, quality = 0.78) =>
    new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      const timeoutId = setTimeout(() => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Tempo esgotado ao carregar imagem.'));
      }, 12000);

      img.onerror = () => {
        clearTimeout(timeoutId);
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Arquivo de imagem inválido.'));
      };

      img.onload = () => {
        clearTimeout(timeoutId);
        try {
          let { width, height } = img;
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(objectUrl);
            reject(new Error('Canvas indisponível.'));
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          URL.revokeObjectURL(objectUrl);
          resolve(dataUrl);
        } catch (err) {
          URL.revokeObjectURL(objectUrl);
          reject(err);
        }
      };

      img.src = objectUrl;
    });

  const handleGalleryImage = async (e, onLoaded, maxWidth = 1280, uploadKey = null) => {
    const inputEl = e.currentTarget;
    const file = inputEl?.files?.[0];
    if (!file) return;

    const isImage =
      file.type.startsWith('image/') ||
      /\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(file.name || '');

    if (!isImage) {
      showToast('Selecione um arquivo de imagem válido.', 'error');
      if (inputEl) inputEl.value = '';
      return;
    }

    if (uploadKey) setUploadingPoemImage(uploadKey);

    try {
      const dataUrl = await compressImageFile(file, maxWidth, 0.78);
      onLoaded(dataUrl);
      showToast('Imagem carregada da galeria.');
    } catch (err) {
      console.error('Erro ao processar imagem:', err);
      // Fallback direto via FileReader caso o navegador não decodifique no canvas (ex.: alguns formatos)
      try {
        const fallbackDataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error('Falha ao ler arquivo.'));
          reader.onload = () => resolve(String(reader.result || ''));
          reader.readAsDataURL(file);
        });
        if (fallbackDataUrl.startsWith('data:image')) {
          onLoaded(fallbackDataUrl);
          showToast('Imagem carregada.');
        } else {
          showToast('Não foi possível carregar essa imagem.', 'error');
        }
      } catch {
        showToast('Não foi possível carregar a imagem.', 'error');
      }
    } finally {
      if (uploadKey) setUploadingPoemImage(null);
      if (inputEl) inputEl.value = '';
    }
  };

  const formatPoemDate = (dateStr) => {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return date.toLocaleDateString('pt-BR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  // Carrega fontes tipográficas no <head>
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

  // Autenticação Firebase Auth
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

  // Assinaturas em tempo real do Firestore
  useEffect(() => {
    if (!db) return;

    const profileRef = doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'profile');
    const poemsColRef = collection(db, 'artifacts', appId, 'public', 'data', 'poems');
    const ratingRef = doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'rating');

    const seedIfEmpty = async () => {
      try {
        const snap = await getDoc(profileRef);
        if (!snap.exists()) {
          await setDoc(profileRef, DEFAULT_PROFILE);
        }
      } catch (err) {
        console.warn('Perfil inicial não semeado:', err);
      }
    };
    seedIfEmpty();

    const unsubProfile = onSnapshot(
      profileRef,
      (docSnap) => {
        if (docSnap.exists()) {
          const data = { ...DEFAULT_PROFILE, ...docSnap.data() };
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
  const totalViews = useMemo(() => poems.reduce((acc, p) => acc + (p.views || 0), 0), [poems]);

  // Salva TODAS as configurações do perfil (identidade, cores, fonte e opacidades)
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const nextProfile = {
      displayName: profileForm.displayName.trim() || 'Autor',
      bio: profileForm.bio ?? '',
      heroStanza: profileForm.heroStanza ?? DEFAULT_PROFILE.heroStanza,
      themeColor: profileForm.themeColor || DEFAULT_PROFILE.themeColor,
      textColor: profileForm.textColor || DEFAULT_PROFILE.textColor,
      accentColor: profileForm.accentColor || DEFAULT_PROFILE.accentColor,
      fontFamily: profileForm.fontFamily === 'inter' ? 'inter' : 'cormorant',
      heroOverlayOpacity: Number(profileForm.heroOverlayOpacity ?? DEFAULT_PROFILE.heroOverlayOpacity),
      readerOverlayOpacity: Number(profileForm.readerOverlayOpacity ?? DEFAULT_PROFILE.readerOverlayOpacity),
      avatarUrl: (profileForm.avatarUrl || '').trim() || DEFAULT_PROFILE.avatarUrl,
      heroBgUrl: (profileForm.heroBgUrl || '').trim() || DEFAULT_PROFILE.heroBgUrl,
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
      showToast('Todas as configurações do perfil foram salvas.');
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
      fontFamily: 'inherit',
      bgColor: '',
      textColor: '',
      overlayOpacity: '',
    });
    setEditingPoem('new');
  };

  const openEditPoem = (poem) => {
    const fallbackDate = poem.createdAt
      ? new Date(poem.createdAt).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0];
    setPoemForm({
      title: poem.title || '',
      content: poem.content || '',
      cardImageUrl: poem.cardImageUrl || '',
      bgImageUrl: poem.bgImageUrl || '',
      status: poem.status || 'draft',
      publishedDate: poem.publishedDate || fallbackDate,
      fontFamily: poem.fontFamily || 'inherit',
      bgColor: poem.bgColor || '',
      textColor: poem.textColor || '',
      overlayOpacity: poem.overlayOpacity ?? '',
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
          {
            ...poemForm,
            id: `local-${Date.now()}`,
            title: poemForm.title.trim(),
            createdAt: Date.now(),
            views: 0,
          },
          ...prev,
        ]);
      } else {
        setPoems((prev) =>
          prev.map((p) =>
            p.id === editingPoem.id ? { ...p, ...poemForm, title: poemForm.title.trim() } : p
          )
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
        await addDoc(poemsColRef, {
          ...poemForm,
          title: poemForm.title.trim(),
          createdAt: Date.now(),
          views: 0,
        });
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
    const nextViews = (poem.views || 0) + 1;
    setPoems((prev) => prev.map((p) => (p.id === poem.id ? { ...p, views: nextViews } : p)));
    if (db && !String(poem.id).startsWith('local-')) {
      try {
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'poems', poem.id), {
          views: nextViews,
        });
      } catch (err) {
        console.warn('Visualização mantida em memória:', err);
      }
    }
  };

  const pageBgColor = profile.themeColor || '#2F3845';
  const textCol = profile.textColor || '#E6E9EC';
  const accentCol = profile.accentColor || '#D4B47A';
  const displayFont =
    (profile.fontFamily || 'cormorant') === 'inter'
      ? "'Inter', sans-serif"
      : "'Cormorant Garamond', serif";
  const heroOpacity =
    typeof profile.heroOverlayOpacity === 'number' ? profile.heroOverlayOpacity : 0.28;
  const readerOpacity =
    typeof profile.readerOverlayOpacity === 'number' ? profile.readerOverlayOpacity : 0.8;

  // --- EXPERIÊNCIA DE LEITURA IMERSIVA ---
  if (currentView === 'reader' && selectedPoem) {
    const poemFont =
      selectedPoem.fontFamily === 'inter'
        ? "'Inter', sans-serif"
        : selectedPoem.fontFamily === 'cormorant'
          ? "'Cormorant Garamond', serif"
          : displayFont;
    const poemBgColor = selectedPoem.bgColor || pageBgColor;
    const poemTextColor = selectedPoem.textColor || textCol;
    const poemOverlay =
      selectedPoem.overlayOpacity !== '' && selectedPoem.overlayOpacity !== undefined
        ? Number(selectedPoem.overlayOpacity)
        : readerOpacity;

    return (
      <div
        className="min-h-screen w-full relative overflow-hidden flex flex-col"
        style={{ backgroundColor: poemBgColor, color: poemTextColor, fontFamily: "'Inter', sans-serif" }}
      >
        <div
          className="fixed inset-0 bg-cover bg-center scale-105"
          style={{ backgroundImage: `url(${selectedPoem.bgImageUrl || profile.heroBgUrl})` }}
        />
        <div
          className="fixed inset-0"
          style={{
            background: `linear-gradient(180deg, rgba(25,31,39,${Math.max(
              0.2,
              poemOverlay - 0.12
            )}) 0%, rgba(25,31,39,${poemOverlay}) 55%, rgba(20,25,32,${Math.min(
              0.96,
              poemOverlay + 0.12
            )}) 100%)`,
          }}
        />
        <header className="relative z-10 w-full max-w-4xl mx-auto px-6 py-8 flex items-center justify-between">
          <button onClick={() => setCurrentView('home')} className="group flex items-center gap-2 text-sm cursor-pointer">
            <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" style={{ color: accentCol }} />
            <span>Voltar à vitrine</span>
          </button>
          <span className="text-xs tracking-[0.22em] uppercase opacity-60">meu eu</span>
        </header>
        <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 pt-6 pb-24">
          <article className="w-full max-w-2xl text-center">
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-normal mb-3" style={{ fontFamily: poemFont }}>
              {selectedPoem.title}
            </h1>
            {selectedPoem.publishedDate && (
              <p className="text-xs tracking-[0.2em] uppercase opacity-60 mb-8">
                {formatPoemDate(selectedPoem.publishedDate)}
              </p>
            )}
            <div className="w-14 h-px mx-auto mb-12 opacity-60" style={{ backgroundColor: accentCol }} />
            <div
              className="text-lg sm:text-xl md:text-[22px] leading-[1.95] mx-auto"
              style={{ fontFamily: poemFont, whiteSpace: 'pre-wrap' }}
            >
              {selectedPoem.content}
            </div>
            <div className="mt-16 text-xs tracking-[0.25em] uppercase opacity-50" style={{ color: accentCol }}>
              ✦
            </div>
          </article>
        </main>
      </div>
    );
  }

  // --- PAINEL DO AUTOR ---
  if (currentView === 'admin') {
    return (
      <div className="min-h-screen w-full" style={{ backgroundColor: '#252D37', color: '#E6E9EC', fontFamily: "'Inter', sans-serif" }}>
        <header className="border-b border-[#6E7478]/25 bg-[#2F3845]/80 backdrop-blur-md sticky top-0 z-30">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Feather className="w-5 h-5 text-[#D4B47A]" />
              <span className="text-xl" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
                Painel do Autor
              </span>
            </div>
            <div className="flex items-center gap-4">
              <button
                onClick={() => setCurrentView('home')}
                className="text-xs sm:text-sm text-[#E6E9EC]/80 hover:text-[#D4B47A] flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> Ver site público
              </button>
              {isAdminUnlocked && (
                <button onClick={handleAdminLogout} className="text-xs opacity-70 hover:opacity-100 cursor-pointer" title="Sair">
                  <LogOut className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </header>

        {!isAdminUnlocked ? (
          <main className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-6 py-12">
            <form
              onSubmit={handleAdminLogin}
              className="w-full max-w-md bg-[#2F3845]/80 border border-[#6E7478]/25 rounded-2xl p-8 space-y-4 shadow-2xl"
            >
              <div className="text-center mb-4">
                <div className="w-12 h-12 rounded-full bg-[#252D37] border border-[#D4B47A]/30 flex items-center justify-center mx-auto mb-4">
                  <Lock className="w-5 h-5 text-[#D4B47A]" />
                </div>
                <h1 className="text-3xl mb-1" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
                  Área Privada
                </h1>
                <p className="text-xs text-[#E6E9EC]/65">Entre com o e-mail e senha do Firebase.</p>
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#E6E9EC]/65 mb-1">E-mail</label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-sm focus:outline-none focus:border-[#D4B47A]"
                  placeholder="seu@email.com"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#E6E9EC]/65 mb-1">Senha</label>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-sm focus:outline-none focus:border-[#D4B47A]"
                  placeholder="••••••••"
                />
              </div>
              {loginError && <p className="text-xs text-red-300 text-center">{loginError}</p>}
              <button
                type="submit"
                disabled={loggingIn}
                className="w-full py-3 rounded-xl text-sm font-medium bg-[#3A453B] border border-[#D4B47A]/45 cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4 text-[#D4B47A]" />
                {loggingIn ? 'Entrando...' : 'Entrar no Painel do Autor'}
              </button>
            </form>
          </main>
        ) : (
          <main className="max-w-6xl mx-auto px-5 sm:px-8 py-8">
            <div className="flex items-center gap-2 border-b border-[#6E7478]/25 mb-8">
              <button
                onClick={() => {
                  setAdminTab('poems');
                  setEditingPoem(null);
                }}
                className={`px-4 py-3 text-sm flex items-center gap-2 border-b-2 cursor-pointer ${
                  adminTab === 'poems'
                    ? 'border-[#D4B47A] text-[#E6E9EC]'
                    : 'border-transparent text-[#E6E9EC]/60 hover:text-[#E6E9EC]'
                }`}
              >
                <BookOpen className="w-4 h-4" /> Poesias ({poems.length})
              </button>
              <button
                onClick={() => setAdminTab('profile')}
                className={`px-4 py-3 text-sm flex items-center gap-2 border-b-2 cursor-pointer ${
                  adminTab === 'profile'
                    ? 'border-[#D4B47A] text-[#E6E9EC]'
                    : 'border-transparent text-[#E6E9EC]/60 hover:text-[#E6E9EC]'
                }`}
              >
                <User className="w-4 h-4" /> Perfil e Paisagem
              </button>
            </div>

            {adminTab === 'profile' && (
              <form onSubmit={handleSaveProfile} className="max-w-3xl space-y-6">
                {/* Seção 1: Identidade e Estrofe */}
                <section className="bg-[#2F3845]/75 border border-[#6E7478]/25 rounded-2xl p-6 sm:p-8 space-y-5">
                  <div className="flex items-center gap-2 border-b border-[#6E7478]/20 pb-3">
                    <User className="w-4 h-4 text-[#D4B47A]" />
                    <h2 className="text-xl" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
                      Identidade e Estrofe
                    </h2>
                  </div>

                  <div>
                    <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-2">
                      Nome de exibição (autor)
                    </label>
                    <input
                      type="text"
                      required
                      value={profileForm.displayName ?? ''}
                      onChange={(e) => setProfileForm({ ...profileForm, displayName: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-sm focus:outline-none focus:border-[#D4B47A]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-2">
                      Biografia
                    </label>
                    <textarea
                      rows={3}
                      value={profileForm.bio ?? ''}
                      onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-sm focus:outline-none focus:border-[#D4B47A]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-2">
                      Estrofe do topo (abertura)
                    </label>
                    <textarea
                      rows={4}
                      value={profileForm.heroStanza ?? ''}
                      onChange={(e) => setProfileForm({ ...profileForm, heroStanza: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-sm focus:outline-none focus:border-[#D4B47A]"
                      style={{ fontFamily: "'Cormorant Garamond', serif" }}
                    />
                  </div>
                </section>

                {/* Seção 2: Cores, Fonte e Opacidade */}
                <section className="bg-[#2F3845]/75 border border-[#6E7478]/25 rounded-2xl p-6 sm:p-8 space-y-6">
                  <div className="flex items-center gap-2 border-b border-[#6E7478]/20 pb-3">
                    <Palette className="w-4 h-4 text-[#D4B47A]" />
                    <h2 className="text-xl" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
                      Cores, Fonte e Opacidade
                    </h2>
                  </div>

                  <div>
                    <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-2">
                      Cor da página
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      <input
                        type="color"
                        value={profileForm.themeColor || '#2F3845'}
                        onChange={(e) => setProfileForm({ ...profileForm, themeColor: e.target.value })}
                        className="w-12 h-10 rounded-lg cursor-pointer bg-transparent border border-[#6E7478]/35 p-0.5"
                      />
                      <input
                        type="text"
                        value={profileForm.themeColor || '#2F3845'}
                        onChange={(e) => setProfileForm({ ...profileForm, themeColor: e.target.value })}
                        className="w-32 px-3 py-2 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-sm"
                      />
                      {[
                        { color: '#2F3845', label: 'Ardósia' },
                        { color: '#3A453B', label: 'Verde-musgo' },
                        { color: '#4A5156', label: 'Cinza-nuvem' },
                        { color: '#262C34', label: 'Noite fria' },
                        { color: '#3D3B47', label: 'Lavanda escura' },
                      ].map((preset) => (
                        <button
                          key={preset.color}
                          type="button"
                          title={preset.label}
                          onClick={() => setProfileForm({ ...profileForm, themeColor: preset.color })}
                          className="w-7 h-7 rounded-full border border-[#E6E9EC]/30 cursor-pointer hover:scale-110 transition-transform"
                          style={{ backgroundColor: preset.color }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-2">
                        Cor do texto
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={profileForm.textColor || '#E6E9EC'}
                          onChange={(e) => setProfileForm({ ...profileForm, textColor: e.target.value })}
                          className="w-11 h-10 rounded-lg cursor-pointer bg-transparent border border-[#6E7478]/35 p-0.5"
                        />
                        <input
                          type="text"
                          value={profileForm.textColor || '#E6E9EC'}
                          onChange={(e) => setProfileForm({ ...profileForm, textColor: e.target.value })}
                          className="flex-1 px-3 py-2 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-2">
                        Cor de destaque
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={profileForm.accentColor || '#D4B47A'}
                          onChange={(e) => setProfileForm({ ...profileForm, accentColor: e.target.value })}
                          className="w-11 h-10 rounded-lg cursor-pointer bg-transparent border border-[#6E7478]/35 p-0.5"
                        />
                        <input
                          type="text"
                          value={profileForm.accentColor || '#D4B47A'}
                          onChange={(e) => setProfileForm({ ...profileForm, accentColor: e.target.value })}
                          className="flex-1 px-3 py-2 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-2 flex items-center gap-1.5">
                      <Type className="w-3.5 h-3.5 text-[#D4B47A]" /> Fonte dos títulos e poesias
                    </label>
                    <select
                      value={profileForm.fontFamily || 'cormorant'}
                      onChange={(e) => setProfileForm({ ...profileForm, fontFamily: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-sm focus:outline-none focus:border-[#D4B47A]"
                    >
                      <option value="cormorant">Cormorant Garamond (clássica / literária)</option>
                      <option value="inter">Inter (limpa / moderna)</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-2 flex items-center gap-1.5">
                        <Sliders className="w-3.5 h-3.5 text-[#D4B47A]" />
                        Opacidade da paisagem (capa): {Math.round((profileForm.heroOverlayOpacity ?? 0.28) * 100)}%
                      </label>
                      <input
                        type="range"
                        min="0"
                        max="0.9"
                        step="0.05"
                        value={profileForm.heroOverlayOpacity ?? 0.28}
                        onChange={(e) =>
                          setProfileForm({ ...profileForm, heroOverlayOpacity: Number(e.target.value) })
                        }
                        className="w-full accent-[#D4B47A] cursor-pointer"
                      />
                    </div>

                    <div>
                      <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-2 flex items-center gap-1.5">
                        <Sliders className="w-3.5 h-3.5 text-[#D4B47A]" />
                        Opacidade do fundo (leitura): {Math.round((profileForm.readerOverlayOpacity ?? 0.8) * 100)}%
                      </label>
                      <input
                        type="range"
                        min="0.2"
                        max="0.95"
                        step="0.05"
                        value={profileForm.readerOverlayOpacity ?? 0.8}
                        onChange={(e) =>
                          setProfileForm({ ...profileForm, readerOverlayOpacity: Number(e.target.value) })
                        }
                        className="w-full accent-[#D4B47A] cursor-pointer"
                      />
                    </div>
                  </div>
                </section>

                {/* Seção 3: Imagens (Avatar e Paisagem) */}
                <section className="bg-[#2F3845]/75 border border-[#6E7478]/25 rounded-2xl p-6 sm:p-8 space-y-5">
                  <div className="flex items-center gap-2 border-b border-[#6E7478]/20 pb-3">
                    <ImageIcon className="w-4 h-4 text-[#D4B47A]" />
                    <h2 className="text-xl" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
                      Imagens do Perfil e Abertura
                    </h2>
                  </div>

                  <div>
                    <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-1.5">
                      Avatar do autor (URL ou galeria)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={profileForm.avatarUrl ?? ''}
                        onChange={(e) => setProfileForm({ ...profileForm, avatarUrl: e.target.value })}
                        className="flex-1 px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-sm"
                        placeholder="https://..."
                      />
                      <label className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/45 text-xs cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-[#D4B47A]" /> Galeria
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleGalleryImage(e, (url) => setProfileForm({ ...profileForm, avatarUrl: url }), 600)}
                        />
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-1.5">
                      Paisagem de abertura (URL ou galeria)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={profileForm.heroBgUrl ?? ''}
                        onChange={(e) => setProfileForm({ ...profileForm, heroBgUrl: e.target.value })}
                        className="flex-1 px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-sm"
                        placeholder="https://..."
                      />
                      <label className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/45 text-xs cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-[#D4B47A]" /> Galeria
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleGalleryImage(e, (url) => setProfileForm({ ...profileForm, heroBgUrl: url }), 1600)}
                        />
                      </label>
                    </div>
                  </div>
                </section>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-medium bg-[#3A453B] border border-[#D4B47A]/45 cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-4 h-4 text-[#D4B47A]" />
                    {saving ? 'Salvando...' : 'Salvar perfil e paisagem'}
                  </button>
                </div>
              </form>
            )}

            {adminTab === 'poems' && editingPoem && (
              <form
                onSubmit={handleSavePoem}
                className="bg-[#2F3845]/75 border border-[#6E7478]/25 rounded-2xl p-6 sm:p-8 space-y-6"
              >
                <div className="flex items-center justify-between border-b border-[#6E7478]/20 pb-4">
                  <h2 className="text-2xl" style={{ fontFamily: displayFont }}>
                    {editingPoem === 'new' ? 'Nova poesia' : 'Editar poesia'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setEditingPoem(null)}
                    className="p-1.5 rounded-lg opacity-70 hover:opacity-100 cursor-pointer"
                    aria-label="Fechar editor"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-1.5">
                      Título
                    </label>
                    <input
                      type="text"
                      required
                      value={poemForm.title}
                      onChange={(e) => setPoemForm({ ...poemForm, title: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-1.5">
                      Status
                    </label>
                    <select
                      value={poemForm.status}
                      onChange={(e) => setPoemForm({ ...poemForm, status: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-sm"
                    >
                      <option value="draft">Rascunho</option>
                      <option value="published">Publicado</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-1.5">
                      Data de lançamento
                    </label>
                    <input
                      type="date"
                      value={poemForm.publishedDate}
                      onChange={(e) => setPoemForm({ ...poemForm, publishedDate: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-sm"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-1.5">
                      Capa da carta (URL)
                    </label>
                    <div className="flex items-stretch gap-2">
                      <input
                        type="text"
                        value={poemForm.cardImageUrl}
                        onChange={(e) => setPoemForm({ ...poemForm, cardImageUrl: e.target.value })}
                        className="min-w-0 flex-1 px-3 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-xs"
                      />
                      <label
                        className={`shrink-0 inline-flex items-center gap-1 px-3 rounded-lg bg-[#252D37] border border-[#6E7478]/45 text-xs cursor-pointer whitespace-nowrap ${
                          uploadingPoemImage === 'card' ? 'opacity-60 pointer-events-none' : ''
                        }`}
                      >
                        <Upload className="w-3.5 h-3.5 text-[#D4B47A]" />
                        <span>{uploadingPoemImage === 'card' ? '...' : 'Foto'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) =>
                            handleGalleryImage(
                              e,
                              (url) => setPoemForm((prev) => ({ ...prev, cardImageUrl: url })),
                              800,
                              'card'
                            )
                          }
                        />
                      </label>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-1.5">
                      Fundo da leitura (URL)
                    </label>
                    <div className="flex items-stretch gap-2">
                      <input
                        type="text"
                        value={poemForm.bgImageUrl}
                        onChange={(e) => setPoemForm({ ...poemForm, bgImageUrl: e.target.value })}
                        className="min-w-0 flex-1 px-3 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-xs"
                      />
                      <label
                        className={`shrink-0 inline-flex items-center gap-1 px-3 rounded-lg bg-[#252D37] border border-[#6E7478]/45 text-xs cursor-pointer whitespace-nowrap ${
                          uploadingPoemImage === 'bg' ? 'opacity-60 pointer-events-none' : ''
                        }`}
                      >
                        <Upload className="w-3.5 h-3.5 text-[#D4B47A]" />
                        <span>{uploadingPoemImage === 'bg' ? '...' : 'Foto'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) =>
                            handleGalleryImage(
                              e,
                              (url) => setPoemForm((prev) => ({ ...prev, bgImageUrl: url })),
                              1400,
                              'bg'
                            )
                          }
                        />
                      </label>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="pt-3 border-t border-[#6E7478]/20 space-y-3">
                    <p className="text-[11px] uppercase tracking-wider text-[#D4B47A]">
                      Estilo desta poesia
                    </p>
                    <div>
                      <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-1.5">
                        Fonte
                      </label>
                      <select
                        value={poemForm.fontFamily || 'inherit'}
                        onChange={(e) => setPoemForm({ ...poemForm, fontFamily: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-sm"
                      >
                        <option value="inherit">Padrão do site</option>
                        <option value="cormorant">Cormorant Garamond</option>
                        <option value="inter">Inter</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-1.5">
                          Cor de fundo
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={poemForm.bgColor || '#2F3845'}
                            onChange={(e) => setPoemForm({ ...poemForm, bgColor: e.target.value })}
                            className="w-10 h-9 rounded bg-transparent border border-[#6E7478]/35 cursor-pointer"
                          />
                          <input
                            type="text"
                            value={poemForm.bgColor}
                            onChange={(e) => setPoemForm({ ...poemForm, bgColor: e.target.value })}
                            placeholder="Padrão"
                            className="w-full px-3 py-2 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-xs"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-1.5">
                          Cor do texto
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={poemForm.textColor || '#E6E9EC'}
                            onChange={(e) => setPoemForm({ ...poemForm, textColor: e.target.value })}
                            className="w-10 h-9 rounded bg-transparent border border-[#6E7478]/35 cursor-pointer"
                          />
                          <input
                            type="text"
                            value={poemForm.textColor}
                            onChange={(e) => setPoemForm({ ...poemForm, textColor: e.target.value })}
                            placeholder="Padrão"
                            className="w-full px-3 py-2 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-xs"
                          />
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-1.5">
                        Opacidade do fundo:{' '}
                        {poemForm.overlayOpacity === ''
                          ? 'Padrão'
                          : `${Math.round(Number(poemForm.overlayOpacity) * 100)}%`}
                      </label>
                      <input
                        type="range"
                        min="0.2"
                        max="0.95"
                        step="0.05"
                        value={poemForm.overlayOpacity === '' ? readerOpacity : poemForm.overlayOpacity}
                        onChange={(e) => setPoemForm({ ...poemForm, overlayOpacity: Number(e.target.value) })}
                        className="w-full accent-[#D4B47A] cursor-pointer"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-1.5">Texto da poesia</label>
                    <textarea
                      rows={14}
                      value={poemForm.content}
                      onChange={(e) => setPoemForm({ ...poemForm, content: e.target.value })}
                      className="w-full px-4 py-3 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-base leading-relaxed"
                      style={{
                        fontFamily:
                          poemForm.fontFamily === 'inter'
                            ? "'Inter', sans-serif"
                            : poemForm.fontFamily === 'cormorant'
                              ? "'Cormorant Garamond', serif"
                              : displayFont,
                        color: poemForm.textColor || undefined,
                        backgroundColor: poemForm.bgColor || undefined,
                        whiteSpace: 'pre-wrap',
                      }}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#6E7478]/20">
                  <button type="button" onClick={() => setEditingPoem(null)} className="px-4 py-2 text-sm opacity-75 hover:opacity-100 cursor-pointer">
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-6 py-2 rounded-lg text-sm font-medium bg-[#3A453B] border border-[#D4B47A]/45 cursor-pointer disabled:opacity-50"
                  >
                    <Check className="w-4 h-4 text-[#D4B47A]" /> {saving ? 'Salvando...' : 'Salvar poesia'}
                  </button>
                </div>
              </form>
            )}

            {adminTab === 'poems' && !editingPoem && (
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                  <div>
                    <p className="text-sm text-[#E6E9EC]/70">Rascunhos ficam ocultos para os visitantes.</p>
                    <p className="text-xs text-[#D4B47A]/90 mt-1 flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5" /> Total de visualizações: <strong>{totalViews}</strong>
                    </p>
                  </div>
                  <button
                    onClick={openNewPoem}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-[#3A453B] border border-[#D4B47A]/45 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-[#D4B47A]" /> Nova poesia
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {poems.map((poem) => (
                    <div key={poem.id} className="flex gap-4 p-4 rounded-xl bg-[#2F3845]/75 border border-[#6E7478]/25">
                      {poem.cardImageUrl && (
                        <img
                          src={poem.cardImageUrl}
                          alt={poem.title}
                          className="w-20 h-28 object-cover rounded-lg flex-shrink-0 border border-[#6E7478]/30"
                        />
                      )}
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <h3 className="text-xl truncate" style={{ fontFamily: displayFont }}>
                              {poem.title}
                            </h3>
                            <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#252D37] border border-[#6E7478]/30">
                              {poem.status}
                            </span>
                          </div>
                          <p className="text-xs text-[#E6E9EC]/55 line-clamp-2">{poem.content}</p>
                          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[#D4B47A]/80">
                            <Eye className="w-3 h-3" />
                            <span>
                              {poem.views || 0} {(poem.views || 0) === 1 ? 'visualização' : 'visualizações'}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 pt-3 mt-2 border-t border-[#6E7478]/15 text-xs">
                          <button onClick={() => openEditPoem(poem)} className="flex items-center gap-1 hover:text-[#D4B47A] cursor-pointer">
                            <Edit3 className="w-3.5 h-3.5" /> Editar
                          </button>
                          <button onClick={() => handleToggleStatus(poem)} className="flex items-center gap-1 hover:text-[#D4B47A] cursor-pointer">
                            {poem.status === 'published' ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            {poem.status === 'published' ? 'Despublicar' : 'Publicar'}
                          </button>
                          <button onClick={() => setPoemToDelete(poem)} className="flex items-center gap-1 text-red-300 ml-auto cursor-pointer">
                            <Trash2 className="w-3.5 h-3.5" /> Excluir
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </main>
        )}

        {poemToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-[#2F3845] border border-[#6E7478]/40 rounded-2xl p-6 max-w-sm w-full shadow-2xl">
              <h3 className="text-2xl mb-2" style={{ fontFamily: displayFont }}>
                Excluir poesia?
              </h3>
              <p className="text-sm text-[#E6E9EC]/75 mb-6">"{poemToDelete.title}" será removida permanentemente.</p>
              <div className="flex justify-end gap-3">
                <button onClick={() => setPoemToDelete(null)} className="px-4 py-2 text-sm opacity-75 cursor-pointer">
                  Cancelar
                </button>
                <button
                  onClick={confirmDeletePoem}
                  className="px-4 py-2 rounded-lg text-sm bg-red-900/60 border border-red-400/30 text-red-100 cursor-pointer"
                >
                  Excluir
                </button>
              </div>
            </div>
          </div>
        )}

        {toast && (
          <div className="fixed bottom-6 right-6 z-50 px-5 py-3 rounded-xl bg-[#2F3845] border border-[#D4B47A]/40 text-sm text-[#E6E9EC] shadow-xl">
            {toast.message}
          </div>
        )}
      </div>
    );
  }

  // --- VITRINE PÚBLICA ---
  if (!profileLoaded) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center" style={{ backgroundColor: '#2F3845', color: '#E6E9EC' }}>
        <p className="text-lg tracking-widest opacity-60 animate-pulse">meu eu...</p>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen w-full transition-colors duration-500"
      style={{ backgroundColor: pageBgColor, color: textCol, fontFamily: "'Inter', sans-serif" }}
    >
      <section className="relative min-h-[82vh] w-full flex flex-col justify-between overflow-hidden">
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${profile.heroBgUrl})` }} />
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(180deg, rgba(20,25,30,${Math.max(
              0.08,
              heroOpacity - 0.1
            )}) 0%, rgba(20,25,30,${heroOpacity}) 58%, ${pageBgColor} 100%)`,
          }}
        />

        <header className="relative z-10 w-full max-w-6xl mx-auto px-6 sm:px-10 py-7 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Star className="w-4 h-4" style={{ color: accentCol }} />
            <span className="text-xl" style={{ fontFamily: displayFont }}>
              meu eu
            </span>
          </div>
          <button
            onClick={() => setCurrentView('admin')}
            className="text-xs tracking-widest uppercase px-4 py-2 rounded-full border border-[#E6E9EC]/25 bg-[#2F3845]/40 backdrop-blur-sm transition-all cursor-pointer flex items-center gap-2"
          >
            <Lock className="w-3 h-3" /> Painel do Autor
          </button>
        </header>

        {(profile.heroStanza ?? DEFAULT_PROFILE.heroStanza) && (
          <div className="relative z-10 w-full max-w-2xl mx-auto px-6 pt-4 pb-2 text-center">
            <p
              className="text-base sm:text-lg md:text-xl italic leading-relaxed opacity-90"
              style={{ fontFamily: displayFont, whiteSpace: 'pre-wrap' }}
            >
              {profile.heroStanza ?? DEFAULT_PROFILE.heroStanza}
            </p>
            <div className="w-10 h-px mx-auto mt-5 opacity-45" style={{ backgroundColor: accentCol }} />
          </div>
        )}

        <div className="relative z-10 w-full max-w-5xl mx-auto px-6 sm:px-10 py-14 md:py-24 flex flex-row items-center md:items-start gap-5 sm:gap-8 md:gap-12">
          <img
            src={profile.avatarUrl}
            alt={profile.displayName}
            className="w-24 h-24 sm:w-36 sm:h-36 md:w-44 md:h-44 rounded-full object-cover shadow-2xl border border-[#E6E9EC]/25 flex-shrink-0"
          />
          <div className="text-left max-w-xl">
            <h1 className="text-3xl sm:text-5xl md:text-6xl font-normal tracking-wide mb-2 sm:mb-4" style={{ fontFamily: displayFont }}>
              {profile.displayName}
            </h1>
            <p className="text-xs sm:text-base leading-relaxed font-light opacity-90">{profile.bio}</p>
          </div>
        </div>
      </section>

      <main className="w-full py-16 sm:py-24 px-6 sm:px-10" style={{ backgroundColor: pageBgColor }}>
        <div className="max-w-6xl mx-auto">
          {loading ? (
            <div className="text-center py-20 text-sm opacity-55">Reunindo as cartas...</div>
          ) : publishedPoems.length === 0 ? (
            <div className="text-center py-20 text-sm opacity-55">Nenhuma poesia publicada ainda.</div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-10">
              {publishedPoems.map((poem) => (
                <button key={poem.id} onClick={() => openPoemReader(poem)} className="group text-center cursor-pointer flex flex-col items-center">
                  <div
                    className="relative w-full max-w-[160px] aspect-[2/3] overflow-hidden rounded-sm border border-[#E6E9EC]/20 p-1 bg-[#262E39]/70 transition-all duration-500 group-hover:-translate-y-1.5"
                    style={{ borderColor: 'rgba(230,233,236,0.2)' }}
                  >
                    <div className="w-full h-full overflow-hidden border border-[#E6E9EC]/15">
                      <img
                        src={poem.cardImageUrl}
                        alt={poem.title}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    </div>
                  </div>
                  <h2
                    className="mt-2.5 text-sm sm:text-base font-normal opacity-90 transition-colors"
                    style={{ fontFamily: displayFont }}
                  >
                    {poem.title}
                  </h2>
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
              <Star className="w-4 h-4" style={{ color: accentCol, fill: userRating > 0 ? accentCol : 'transparent' }} />
              <span className="text-lg" style={{ fontFamily: displayFont }}>
                Avalie este universo poético
              </span>
            </span>
            <span className="text-xs" style={{ color: accentCol }}>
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
                      <Star className="w-6 h-6" style={{ color: accentCol, fill: isFilled ? accentCol : 'transparent' }} />
                    </button>
                  );
                })}
              </div>
              <p className="text-xs opacity-75">
                {ratingStats.count > 0
                  ? `Média ${averageRating} / 5 (${ratingStats.count} ${ratingStats.count === 1 ? 'avaliação' : 'avaliações'})`
                  : 'Toque em uma estrela para avaliar'}
                {userRating > 0 ? ` • Sua nota: ${userRating}★` : ''}
              </p>
            </div>
          )}
        </div>

        <p className="text-sm opacity-45" style={{ fontFamily: displayFont }}>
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
