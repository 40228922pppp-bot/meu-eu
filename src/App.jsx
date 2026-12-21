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

// --- DADOS INICIAIS DE EXEMPLO (POPULADOS SE O BANCO ESTIVER VAZIO) ---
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
  readerFont: 'cormorant',
  readerTextColor: '#E6E9EC',
  readerOverlayColor: '#2F3845',
  readerOverlayOpacity: 0.45,
};

const READER_FONT_OPTIONS = {
  cormorant: "'Cormorant Garamond', serif",
  inter: "'Inter', sans-serif",
  lora: "'Lora', serif",
  playfair: "'Playfair Display', serif",
  italicSerif: "'Cormorant Garamond', serif",
};

const hexToRgba = (hex, alpha) => {
  const clean = (hex || '#2F3845').replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(47, 56, 69, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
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
  {
    id: 'poem-2',
    title: 'O Campo Silencioso',
    status: 'published',
    publishedDate: '2026-10-22',
    cardImageUrl:
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80',
    bgImageUrl:
      'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=1800&q=80',
    content: `A neblina desce devagar sobre o capim frio,
escondendo a linha onde a terra acaba.
A lua, pequena, apenas observa
o que o entardecer deixou inacabado.

Aqui, as palavras pesam menos.
Basta respirar o ar de chuva próxima
e deixar o tempo passar sem pressa.`,
    createdAt: 1730000002000,
  },
  {
    id: 'poem-3',
    title: 'Ausência em Outubro',
    status: 'published',
    publishedDate: '2026-10-29',
    cardImageUrl:
      'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=800&q=80',
    bgImageUrl:
      'https://images.unsplash.com/photo-1444464666168-49d633b86797?auto=format&fit=crop&w=1800&q=80',
    content: `Deixei uma xícara esquecida na varanda
enquanto o céu fechava em cinza-chumbo.
Não era saudade de um rosto exato,
mas da calma que a tua voz trazia à tarde.

Outubro sabe repetir o mesmo gesto:
anuncia a tempestade que não vem
e vai embora deixando o cheiro de terra molhada.`,
    createdAt: 1730000003000,
  },
  {
    id: 'poem-4',
    title: 'Luzes de Âmbar',
    status: 'published',
    publishedDate: '2026-11-05',
    cardImageUrl:
      'https://images.unsplash.com/photo-1493246507139-91e8fad9978e?auto=format&fit=crop&w=800&q=80',
    bgImageUrl:
      'https://images.unsplash.com/photo-1504608524841-42fe6f032b4b?auto=format&fit=crop&w=1800&q=80',
    content: `Os postes acendem antes do anoitecer,
riscando de âmbar a calçada cinzenta.
É um calor pequeno, quase tímido,
que basta para não esquecermos o caminho.

Na melancolia das horas lentas,
até a luz mais fraca vira abrigo
para quem aprendeu a caminhar sozinho.`,
    createdAt: 1730000004000,
  },
];

// --- COMPONENTE PRINCIPAL ---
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

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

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
    readerFont: 'cormorant',
    readerTextColor: '#E6E9EC',
    readerOverlayColor: '#2F3845',
    readerOverlayOpacity: 0.45,
  });
  const [saving, setSaving] = useState(false);

  // Comprime a imagem da galeria para Data URL (JPEG) para caber com folga no Firestore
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
      'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400&family=Inter:wght@300;400;500&family=Lora:ital,wght@0,400;0,500;1,400&family=Playfair+Display:ital,wght@0,400;0,600;1,400&display=swap';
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

    if (
      typeof __initial_auth_token !== 'undefined' &&
      __initial_auth_token
    ) {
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
      if (
        err?.code === 'auth/invalid-credential' ||
        err?.code === 'auth/user-not-found' ||
        err?.code === 'auth/wrong-password'
      ) {
        setLoginError(
          'E-mail ou senha incorretos. Confira seu usuário em Authentication → Usuários no Firebase.'
        );
      } else if (err?.code === 'auth/too-many-requests') {
        setLoginError(
          'Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.'
        );
      } else {
        console.error('Erro ao fazer login:', err);
        setLoginError('Não foi possível entrar agora. Tente novamente.');
      }
    } finally {
      setLoggingIn(false);
    }
  };

  const handleAdminLogout = async () => {
    try {
      if (auth) {
        await signOut(auth);
      }
    } catch (err) {
      console.error('Erro ao sair:', err);
    }
    setIsAdminUnlocked(false);
    setCurrentView('home');
  };

  useEffect(() => {
    if (!db) return;

    const profileRef = doc(
      db,
      'artifacts',
      appId,
      'public',
      'data',
      'settings',
      'profile'
    );
    const poemsColRef = collection(
      db,
      'artifacts',
      appId,
      'public',
      'data',
      'poems'
    );

    const seedIfEmpty = async () => {
      try {
        const snap = await getDoc(profileRef);
        if (!snap.exists()) {
          await setDoc(profileRef, DEFAULT_PROFILE);
        }
      } catch (err) {
        console.error('Erro ao inicializar perfil:', err);
      }
    };
    seedIfEmpty();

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
      (err) => {
        console.error('Erro ao escutar perfil:', err);
        setProfileLoaded(true);
      }
    );

    let seededPoems = false;
    const unsubPoems = onSnapshot(
      poemsColRef,
      async (snapshot) => {
        if (snapshot.empty && !seededPoems) {
          seededPoems = true;
          try {
            for (const p of DEFAULT_POEMS) {
              const { id, ...poemData } = p;
              await addDoc(poemsColRef, poemData);
            }
          } catch (err) {
            console.error('Erro ao popular poemas iniciais:', err);
          }
          return;
        }
        const list = snapshot.docs.map((d) => ({
          ...d.data(),
          id: d.id,
        }));
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setPoems(list);
        setLoading(false);
      },
      (err) => {
        console.error('Erro ao escutar poesias:', err);
        setLoading(false);
      }
    );

    return () => {
      unsubProfile();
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

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const nextProfile = {
      displayName: profileForm.displayName.trim() || 'Autor',
      bio: profileForm.bio,
      heroStanza: profileForm.heroStanza ?? DEFAULT_PROFILE.heroStanza,
      themeColor: profileForm.themeColor || DEFAULT_PROFILE.themeColor,
      avatarUrl: profileForm.avatarUrl.trim() || DEFAULT_PROFILE.avatarUrl,
      heroBgUrl: profileForm.heroBgUrl.trim() || DEFAULT_PROFILE.heroBgUrl,
      readerFont: profileForm.readerFont || DEFAULT_PROFILE.readerFont,
      readerTextColor:
        profileForm.readerTextColor || DEFAULT_PROFILE.readerTextColor,
      readerOverlayColor:
        profileForm.readerOverlayColor || DEFAULT_PROFILE.readerOverlayColor,
      readerOverlayOpacity:
        typeof profileForm.readerOverlayOpacity === 'number'
          ? profileForm.readerOverlayOpacity
          : DEFAULT_PROFILE.readerOverlayOpacity,
    };

    if (!user || !db) {
      setProfile(nextProfile);
      setProfileForm(nextProfile);
      showToast('Perfil atualizado (modo demonstração).');
      return;
    }

    setSaving(true);
    try {
      const profileRef = doc(
        db,
        'artifacts',
        appId,
        'public',
        'data',
        'settings',
        'profile'
      );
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
      cardImageUrl:
        'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=800&q=80',
      bgImageUrl:
        'https://images.unsplash.com/photo-1515694346937-94d85e41e6f0?auto=format&fit=crop&w=1800&q=80',
      status: 'draft',
      publishedDate: today,
      readerFont: profile.readerFont || 'cormorant',
      readerTextColor: profile.readerTextColor || '#E6E9EC',
      readerOverlayColor: profile.readerOverlayColor || '#2F3845',
      readerOverlayOpacity:
        typeof profile.readerOverlayOpacity === 'number'
          ? profile.readerOverlayOpacity
          : 0.45,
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
      readerFont: poem.readerFont || profile.readerFont || 'cormorant',
      readerTextColor:
        poem.readerTextColor || profile.readerTextColor || '#E6E9EC',
      readerOverlayColor:
        poem.readerOverlayColor || profile.readerOverlayColor || '#2F3845',
      readerOverlayOpacity:
        typeof poem.readerOverlayOpacity === 'number'
          ? poem.readerOverlayOpacity
          : typeof profile.readerOverlayOpacity === 'number'
          ? profile.readerOverlayOpacity
          : 0.45,
    });
    setEditingPoem(poem);
  };

  const handleSavePoem = async (e) => {
    e.preventDefault();
    if (!poemForm.title.trim()) {
      showToast('O título da poesia é obrigatório.', 'error');
      return;
    }

    const poemPayload = {
      title: poemForm.title.trim(),
      content: poemForm.content,
      cardImageUrl: poemForm.cardImageUrl.trim(),
      bgImageUrl: poemForm.bgImageUrl.trim(),
      status: poemForm.status,
      publishedDate: poemForm.publishedDate,
      readerFont: poemForm.readerFont || 'cormorant',
      readerTextColor: poemForm.readerTextColor || '#E6E9EC',
      readerOverlayColor: poemForm.readerOverlayColor || '#2F3845',
      readerOverlayOpacity:
        typeof poemForm.readerOverlayOpacity === 'number'
          ? poemForm.readerOverlayOpacity
          : 0.45,
    };

    if (!user || !db) {
      if (editingPoem === 'new') {
        const newPoem = {
          ...poemPayload,
          id: `local-${Date.now()}`,
          createdAt: Date.now(),
        };
        setPoems((prev) => [newPoem, ...prev]);
        showToast('Nova poesia salva (modo demonstração).');
      } else {
        setPoems((prev) =>
          prev.map((p) =>
            p.id === editingPoem.id ? { ...p, ...poemPayload } : p
          )
        );
        showToast('Poesia atualizada (modo demonstração).');
      }
      setEditingPoem(null);
      return;
    }

    setSaving(true);
    try {
      const poemsColRef = collection(
        db,
        'artifacts',
        appId,
        'public',
        'data',
        'poems'
      );
      if (editingPoem === 'new') {
        await addDoc(poemsColRef, {
          ...poemPayload,
          createdAt: Date.now(),
        });
        showToast('Nova poesia salva.');
      } else {
        const docRef = doc(
          db,
          'artifacts',
          appId,
          'public',
          'data',
          'poems',
          editingPoem.id
        );
        await updateDoc(docRef, poemPayload);
        showToast('Poesia atualizada.');
      }
      setEditingPoem(null);
    } catch (err) {
      console.error('Erro ao salvar poesia:', err);
      showToast('Erro ao salvar a poesia.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (poem) => {
    const nextStatus = poem.status === 'published' ? 'draft' : 'published';
    if (!user || !db) {
      setPoems((prev) =>
        prev.map((p) => (p.id === poem.id ? { ...p, status: nextStatus } : p))
      );
      showToast(
        nextStatus === 'published'
          ? 'Poesia publicada na vitrine.'
          : 'Poesia movida para rascunhos.'
      );
      return;
    }

    try {
      const docRef = doc(
        db,
        'artifacts',
        appId,
        'public',
        'data',
        'poems',
        poem.id
      );
      await updateDoc(docRef, { status: nextStatus });
      showToast(
        nextStatus === 'published'
          ? 'Poesia publicada na vitrine.'
          : 'Poesia movida para rascunhos.'
      );
    } catch (err) {
      console.error('Erro ao alternar status:', err);
      showToast('Erro ao atualizar status.', 'error');
    }
  };

  const confirmDeletePoem = async () => {
    if (!poemToDelete) return;
    if (!user || !db) {
      setPoems((prev) => prev.filter((p) => p.id !== poemToDelete.id));
      showToast('Poesia excluída.');
      setPoemToDelete(null);
      return;
    }

    try {
      const docRef = doc(
        db,
        'artifacts',
        appId,
        'public',
        'data',
        'poems',
        poemToDelete.id
      );
      await deleteDoc(docRef);
      showToast('Poesia excluída.');
      setPoemToDelete(null);
    } catch (err) {
      console.error('Erro ao excluir poesia:', err);
      showToast('Erro ao excluir a poesia.', 'error');
    }
  };

  const openPoemReader = async (poem) => {
    setSelectedPoemId(poem.id);
    setCurrentView('reader');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const nextViews = (poem.views || 0) + 1;
    setPoems((prev) =>
      prev.map((p) => (p.id === poem.id ? { ...p, views: nextViews } : p))
    );

    if (user && db) {
      try {
        const docRef = doc(
          db,
          'artifacts',
          appId,
          'public',
          'data',
          'poems',
          poem.id
        );
        await updateDoc(docRef, { views: nextViews });
      } catch (err) {
        console.error('Erro ao registrar visualização:', err);
      }
    }
  };

  if (currentView === 'reader' && selectedPoem) {
    const readerFontKey =
      selectedPoem.readerFont || profile.readerFont || 'cormorant';
    const readerFontFamily =
      READER_FONT_OPTIONS[readerFontKey] || READER_FONT_OPTIONS.cormorant;
    const readerFontStyle = readerFontKey === 'italicSerif' ? 'italic' : 'normal';
    const readerTextColor =
      selectedPoem.readerTextColor || profile.readerTextColor || '#E6E9EC';
    const overlayHex =
      selectedPoem.readerOverlayColor || profile.readerOverlayColor || '#2F3845';
    const overlayOpacity =
      typeof selectedPoem.readerOverlayOpacity === 'number'
        ? selectedPoem.readerOverlayOpacity
        : typeof profile.readerOverlayOpacity === 'number'
        ? profile.readerOverlayOpacity
        : 0.45;

    const topAlpha = Math.max(0, Math.min(1, overlayOpacity * 0.65));
    const midAlpha = Math.max(0, Math.min(1, overlayOpacity));
    const bottomAlpha = Math.max(0, Math.min(1, overlayOpacity * 1.25));

    return (
      <div
        className="min-h-screen w-full relative overflow-hidden flex flex-col"
        style={{
          backgroundColor: overlayHex,
          color: readerTextColor,
          fontFamily: "'Inter', sans-serif",
        }}
      >
        {/* Fotografia de fundo exclusiva da poesia */}
        <div
          className="fixed inset-0 bg-cover bg-center scale-105 transition-transform duration-1000"
          style={{
            backgroundImage: `url(${
              selectedPoem.bgImageUrl || profile.heroBgUrl
            })`,
          }}
        />
        {/* Película atmosférica com cor e opacidade ajustáveis */}
        <div
          className="fixed inset-0 transition-all duration-300"
          style={{
            background: `linear-gradient(180deg, ${hexToRgba(
              overlayHex,
              topAlpha
            )} 0%, ${hexToRgba(overlayHex, midAlpha)} 55%, ${hexToRgba(
              overlayHex,
              bottomAlpha
            )} 100%)`,
          }}
        />

        {/* Barra superior discreta */}
        <header className="relative z-10 w-full max-w-4xl mx-auto px-6 py-8 flex items-center justify-between">
          <button
            onClick={() => setCurrentView('home')}
            className="group flex items-center gap-2 text-sm tracking-wide transition-colors cursor-pointer"
            style={{ color: readerTextColor }}
          >
            <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1 text-[#D4B47A]" />
            <span className="opacity-85 group-hover:opacity-100">
              Voltar à vitrine
            </span>
          </button>
          <span
            className="text-xs tracking-[0.22em] uppercase opacity-60"
            style={{ color: readerTextColor }}
          >
            meu eu
          </span>
        </header>

        {/* Texto da poesia centralizado com preservação absoluta das estrofes */}
        <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 pt-6 pb-24">
          <article className="w-full max-w-2xl text-center">
            <h1
              className="text-4xl sm:text-5xl md:text-6xl font-normal tracking-wide mb-3"
              style={{
                fontFamily: readerFontFamily,
                fontStyle: readerFontStyle,
                color: readerTextColor,
              }}
            >
              {selectedPoem.title}
            </h1>

            {selectedPoem.publishedDate && (
              <p
                className="text-xs tracking-[0.2em] uppercase opacity-70 mb-8"
                style={{ color: readerTextColor }}
              >
                {formatPoemDate(selectedPoem.publishedDate)}
              </p>
            )}

            <div
              className="w-14 h-px mx-auto mb-12 opacity-60"
              style={{ backgroundColor: '#D4B47A' }}
            />

            <div
              className="text-lg sm:text-xl md:text-[22px] leading-[1.95] font-normal opacity-95 mx-auto"
              style={{
                fontFamily: readerFontFamily,
                fontStyle: readerFontStyle,
                whiteSpace: 'pre-wrap',
                color: readerTextColor,
              }}
            >
              {selectedPoem.content}
            </div>

            <div
              className="mt-16 text-xs tracking-[0.25em] uppercase opacity-50"
              style={{ color: '#D4B47A' }}
            >
              ✦
            </div>
          </article>
        </main>
      </div>
    );
  }

  if (currentView === 'admin') {
    return (
      <div
        className="min-h-screen w-full"
        style={{
          backgroundColor: '#252D37',
          color: '#E6E9EC',
          fontFamily: "'Inter', sans-serif",
        }}
      >
        <header className="border-b border-[#6E7478]/25 bg-[#2F3845]/80 backdrop-blur-md sticky top-0 z-30">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Feather className="w-5 h-5 text-[#D4B47A]" />
              <span
                className="text-xl tracking-wide"
                style={{ fontFamily: "'Cormorant Garamond', serif" }}
              >
                Painel do Autor
              </span>
            </div>

            <div className="flex items-center gap-4">
              <button
                onClick={() => setCurrentView('home')}
                className="text-xs sm:text-sm text-[#E6E9EC]/80 hover:text-[#D4B47A] transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Ver site público
              </button>
              {isAdminUnlocked && (
                <button
                  onClick={handleAdminLogout}
                  className="text-xs text-[#E6E9EC]/60 hover:text-[#E6E9EC] flex items-center gap-1.5 cursor-pointer"
                  title="Sair do painel"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </header>

        {!isAdminUnlocked ? (
          <main className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-6 py-12">
            <div className="w-full max-w-md bg-[#2F3845]/80 border border-[#6E7478]/25 rounded-2xl p-8 text-center shadow-2xl">
              <div className="w-12 h-12 rounded-full bg-[#252D37] border border-[#D4B47A]/30 flex items-center justify-center mx-auto mb-5">
                <Lock className="w-5 h-5 text-[#D4B47A]" />
              </div>
              <h1
                className="text-3xl mb-2"
                style={{ fontFamily: "'Cormorant Garamond', serif" }}
              >
                Área Privada
              </h1>
              <p className="text-sm text-[#E6E9EC]/70 leading-relaxed mb-6">
                Entre com o e-mail e a senha que você cadastrou no Firebase para
                gerenciar o seu universo poético.
              </p>

              <form onSubmit={handleAdminLogin} className="space-y-4 text-left">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#E6E9EC]/65 mb-1.5">
                    E-mail
                  </label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-[#E6E9EC] text-sm focus:outline-none focus:border-[#D4B47A]"
                    placeholder="seu@email.com"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#E6E9EC]/65 mb-1.5">
                    Senha
                  </label>
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-[#E6E9EC] text-sm focus:outline-none focus:border-[#D4B47A]"
                    placeholder="••••••••"
                  />
                </div>

                {loginError && (
                  <p className="text-xs text-red-300 text-center pt-1">
                    {loginError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loggingIn}
                  className="w-full py-3 px-4 rounded-xl text-sm font-medium transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 mt-2"
                  style={{
                    backgroundColor: '#3A453B',
                    color: '#E6E9EC',
                    border: '1px solid rgba(212, 180, 122, 0.45)',
                  }}
                >
                  <Sparkles className="w-4 h-4 text-[#D4B47A]" />
                  {loggingIn ? 'Entrando...' : 'Entrar no Painel do Autor'}
                </button>
              </form>

              <p className="text-[11px] text-[#E6E9EC]/45 mt-5">
                Sessão protegida pelo Firebase Authentication.
              </p>
            </div>
          </main>
        ) : (
          <main className="max-w-6xl mx-auto px-5 sm:px-8 py-8">
            <div className="flex items-center gap-2 border-b border-[#6E7478]/25 mb-8">
              <button
                onClick={() => {
                  setAdminTab('poems');
                  setEditingPoem(null);
                }}
                className={`px-4 py-3 text-sm flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
                  adminTab === 'poems'
                    ? 'border-[#D4B47A] text-[#E6E9EC]'
                    : 'border-transparent text-[#E6E9EC]/60 hover:text-[#E6E9EC]'
                }`}
              >
                <BookOpen className="w-4 h-4" />
                Poesias ({poems.length})
              </button>
              <button
                onClick={() => setAdminTab('profile')}
                className={`px-4 py-3 text-sm flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
                  adminTab === 'profile'
                    ? 'border-[#D4B47A] text-[#E6E9EC]'
                    : 'border-transparent text-[#E6E9EC]/60 hover:text-[#E6E9EC]'
                }`}
              >
                <User className="w-4 h-4" />
                Perfil e Paisagem
              </button>
            </div>

            {adminTab === 'profile' && (
              <form
                onSubmit={handleSaveProfile}
                className="max-w-2xl bg-[#2F3845]/75 border border-[#6E7478]/25 rounded-2xl p-6 sm:p-8 space-y-6"
              >
                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-2">
                    Nome de exibição (autor)
                  </label>
                  <input
                    type="text"
                    required
                    value={profileForm.displayName ?? ''}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        displayName: e.target.value,
                      })
                    }
                    className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-[#E6E9EC] text-sm focus:outline-none focus:border-[#D4B47A]"
                    placeholder="Seu nome ou pseudônimo"
                  />
                </div>

                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-2">
                    Biografia
                  </label>
                  <textarea
                    rows={4}
                    value={profileForm.bio ?? ''}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        bio: e.target.value,
                      })
                    }
                    className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-[#E6E9EC] text-sm leading-relaxed focus:outline-none focus:border-[#D4B47A]"
                    placeholder="Conte um pouco sobre você e o seu universo poético..."
                  />
                </div>

                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-2">
                    Estrofe poética do topo (abertura)
                  </label>
                  <textarea
                    rows={4}
                    value={profileForm.heroStanza ?? ''}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        heroStanza: e.target.value,
                      })
                    }
                    className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-[#E6E9EC] text-sm leading-relaxed focus:outline-none focus:border-[#D4B47A]"
                    style={{
                      fontFamily: "'Cormorant Garamond', serif",
                      whiteSpace: 'pre-wrap',
                    }}
                    placeholder="Escreva a estrofe que aparecerá no topo do site..."
                  />
                </div>

                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-2">
                    Fotografia de perfil
                  </label>
                  <div className="flex items-center gap-4">
                    <img
                      src={profileForm.avatarUrl || DEFAULT_PROFILE.avatarUrl}
                      alt="Prévia do perfil"
                      className="w-16 h-16 rounded-full object-cover border border-[#6E7478]/40 flex-shrink-0"
                    />
                    <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/45 hover:border-[#D4B47A] text-[#E6E9EC] text-sm cursor-pointer transition-colors">
                      <Upload className="w-4 h-4 text-[#D4B47A]" />
                      Escolher da galeria
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleGalleryImage(
                            e,
                            (url) =>
                              setProfileForm({
                                ...profileForm,
                                avatarUrl: url,
                              }),
                            500
                          )
                        }
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-2">
                    Paisagem de abertura (wallpaper / capa)
                  </label>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <img
                      src={profileForm.heroBgUrl || DEFAULT_PROFILE.heroBgUrl}
                      alt="Prévia do wallpaper"
                      className="w-full sm:w-40 h-20 rounded-lg object-cover border border-[#6E7478]/40 flex-shrink-0"
                    />
                    <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/45 hover:border-[#D4B47A] text-[#E6E9EC] text-sm cursor-pointer transition-colors">
                      <Upload className="w-4 h-4 text-[#D4B47A]" />
                      Escolher da galeria
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleGalleryImage(
                            e,
                            (url) =>
                              setProfileForm({
                                ...profileForm,
                                heroBgUrl: url,
                              }),
                            1280
                          )
                        }
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-2">
                    Cor da página (fundo da vitrine e transição)
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="color"
                      value={profileForm.themeColor || '#2F3845'}
                      onChange={(e) =>
                        setProfileForm({
                          ...profileForm,
                          themeColor: e.target.value,
                        })
                      }
                      className="w-12 h-10 rounded-lg cursor-pointer bg-transparent border border-[#6E7478]/35 p-0.5"
                    />
                    <input
                      type="text"
                      value={profileForm.themeColor || '#2F3845'}
                      onChange={(e) =>
                        setProfileForm({
                          ...profileForm,
                          themeColor: e.target.value,
                        })
                      }
                      className="w-32 px-3 py-2 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-[#E6E9EC] text-sm focus:outline-none focus:border-[#D4B47A]"
                      placeholder="#2F3845"
                    />
                    <div className="flex items-center gap-2">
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
                          onClick={() =>
                            setProfileForm({
                              ...profileForm,
                              themeColor: preset.color,
                            })
                          }
                          className="w-7 h-7 rounded-full border border-[#E6E9EC]/30 cursor-pointer transition-transform hover:scale-110"
                          style={{ backgroundColor: preset.color }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: '#3A453B',
                    color: '#E6E9EC',
                    border: '1px solid rgba(212, 180, 122, 0.45)',
                  }}
                >
                  <Save className="w-4 h-4 text-[#D4B47A]" />
                  {saving ? 'Salvando...' : 'Salvar alterações'}
                </button>

                <div className="pt-6 border-t border-[#6E7478]/20 space-y-5">
                  <p className="text-xs uppercase tracking-wider text-[#D4B47A]">
                    Estilo padrão da leitura de poesias
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-2">
                        Fonte padrão
                      </label>
                      <select
                        value={profileForm.readerFont || 'cormorant'}
                        onChange={(e) =>
                          setProfileForm({
                            ...profileForm,
                            readerFont: e.target.value,
                          })
                        }
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-[#E6E9EC] text-sm focus:outline-none focus:border-[#D4B47A]"
                      >
                        <option value="cormorant">Cormorant Garamond</option>
                        <option value="italicSerif">Cormorant (Itálico)</option>
                        <option value="lora">Lora</option>
                        <option value="playfair">Playfair Display</option>
                        <option value="inter">Inter (Limpa)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-2">
                        Cor da letra padrão
                      </label>
                      <div className="flex items-center gap-2.5">
                        <input
                          type="color"
                          value={profileForm.readerTextColor || '#E6E9EC'}
                          onChange={(e) =>
                            setProfileForm({
                              ...profileForm,
                              readerTextColor: e.target.value,
                            })
                          }
                          className="w-11 h-10 rounded-lg cursor-pointer bg-transparent border border-[#6E7478]/35 p-0.5"
                        />
                        <input
                          type="text"
                          value={profileForm.readerTextColor || '#E6E9EC'}
                          onChange={(e) =>
                            setProfileForm({
                              ...profileForm,
                              readerTextColor: e.target.value,
                            })
                          }
                          className="flex-1 px-3 py-2 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-[#E6E9EC] text-sm focus:outline-none focus:border-[#D4B47A]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-2">
                        Cor da película sobre o fundo
                      </label>
                      <div className="flex items-center gap-2.5">
                        <input
                          type="color"
                          value={profileForm.readerOverlayColor || '#2F3845'}
                          onChange={(e) =>
                            setProfileForm({
                              ...profileForm,
                              readerOverlayColor: e.target.value,
                            })
                          }
                          className="w-11 h-10 rounded-lg cursor-pointer bg-transparent border border-[#6E7478]/35 p-0.5"
                        />
                        <input
                          type="text"
                          value={profileForm.readerOverlayColor || '#2F3845'}
                          onChange={(e) =>
                            setProfileForm({
                              ...profileForm,
                              readerOverlayColor: e.target.value,
                            })
                          }
                          className="flex-1 px-3 py-2 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-[#E6E9EC] text-sm focus:outline-none focus:border-[#D4B47A]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-2">
                        Opacidade da película:{' '}
                        <strong className="text-[#D4B47A]">
                          {Math.round(
                            (profileForm.readerOverlayOpacity ?? 0.45) * 100
                          )}
                          %
                        </strong>
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={0.95}
                        step={0.05}
                        value={profileForm.readerOverlayOpacity ?? 0.45}
                        onChange={(e) =>
                          setProfileForm({
                            ...profileForm,
                            readerOverlayOpacity: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#D4B47A] cursor-pointer mt-2"
                      />
                    </div>
                  </div>
                </div>
              </form>
            )}

            {adminTab === 'poems' && editingPoem && (
              <form
                onSubmit={handleSavePoem}
                className="bg-[#2F3845]/80 border border-[#6E7478]/25 rounded-2xl p-6 sm:p-8 space-y-6"
              >
                <div className="flex items-center justify-between border-b border-[#6E7478]/20 pb-4">
                  <h2
                    className="text-2xl"
                    style={{ fontFamily: "'Cormorant Garamond', serif" }}
                  >
                    {editingPoem === 'new' ? 'Nova Poesia' : 'Editar Poesia'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setEditingPoem(null)}
                    className="text-[#E6E9EC]/60 hover:text-[#E6E9EC] cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-2">
                        Título da poesia
                      </label>
                      <input
                        type="text"
                        required
                        value={poemForm.title}
                        onChange={(e) =>
                          setPoemForm({ ...poemForm, title: e.target.value })
                        }
                        className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-[#E6E9EC] text-sm focus:outline-none focus:border-[#D4B47A]"
                        placeholder="Ex: Tarde de Neblina"
                      />
                    </div>

                    <div>
                      <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-2">
                        Status de publicação
                      </label>
                      <select
                        value={poemForm.status}
                        onChange={(e) =>
                          setPoemForm({ ...poemForm, status: e.target.value })
                        }
                        className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-[#E6E9EC] text-sm focus:outline-none focus:border-[#D4B47A]"
                      >
                        <option value="draft">
                          Rascunho (visível apenas aqui)
                        </option>
                        <option value="published">
                          Publicado (visível na vitrine)
                        </option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-2">
                        Data de lançamento
                      </label>
                      <input
                        type="date"
                        value={poemForm.publishedDate}
                        onChange={(e) =>
                          setPoemForm({
                            ...poemForm,
                            publishedDate: e.target.value,
                          })
                        }
                        className="w-full px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-[#E6E9EC] text-sm focus:outline-none focus:border-[#D4B47A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-2 flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-[#D4B47A]" />
                        Imagem da carta (vitrine)
                      </label>
                      <div className="flex items-center gap-4">
                        {poemForm.cardImageUrl && (
                          <img
                            src={poemForm.cardImageUrl}
                            alt="Prévia da carta"
                            className="w-12 h-16 rounded object-cover border border-[#6E7478]/40 flex-shrink-0"
                          />
                        )}
                        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/45 hover:border-[#D4B47A] text-[#E6E9EC] text-sm cursor-pointer transition-colors">
                          <Upload className="w-4 h-4 text-[#D4B47A]" />
                          Escolher da galeria
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) =>
                              handleGalleryImage(
                                e,
                                (url) =>
                                  setPoemForm({
                                    ...poemForm,
                                    cardImageUrl: url,
                                  }),
                                600
                              )
                            }
                          />
                        </label>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-2 flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-[#D4B47A]" />
                        Fotografia de fundo (leitura)
                      </label>
                      <div className="flex items-center gap-4">
                        {poemForm.bgImageUrl && (
                          <img
                            src={poemForm.bgImageUrl}
                            alt="Prévia do fundo"
                            className="w-20 h-14 rounded object-cover border border-[#6E7478]/40 flex-shrink-0"
                          />
                        )}
                        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#252D37] border border-[#6E7478]/45 hover:border-[#D4B47A] text-[#E6E9EC] text-sm cursor-pointer transition-colors">
                          <Upload className="w-4 h-4 text-[#D4B47A]" />
                          Escolher da galeria
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) =>
                              handleGalleryImage(
                                e,
                                (url) =>
                                  setPoemForm({
                                    ...poemForm,
                                    bgImageUrl: url,
                                  }),
                                1280
                              )
                            }
                          />
                        </label>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#252D37]/80 border border-[#6E7478]/30 space-y-3">
                      <p className="text-xs uppercase tracking-wider text-[#D4B47A]">
                        Estilo desta poesia na leitura
                      </p>

                      <div>
                        <label className="block text-[11px] uppercase tracking-wider text-[#E6E9EC]/65 mb-1.5">
                          Fonte
                        </label>
                        <select
                          value={poemForm.readerFont || 'cormorant'}
                          onChange={(e) =>
                            setPoemForm({
                              ...poemForm,
                              readerFont: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg bg-[#2F3845] border border-[#6E7478]/35 text-[#E6E9EC] text-sm focus:outline-none focus:border-[#D4B47A]"
                        >
                          <option value="cormorant">Cormorant Garamond</option>
                          <option value="italicSerif">Cormorant (Itálico)</option>
                          <option value="lora">Lora</option>
                          <option value="playfair">Playfair Display</option>
                          <option value="inter">Inter (Limpa)</option>
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] uppercase tracking-wider text-[#E6E9EC]/65 mb-1.5">
                            Cor da letra
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={poemForm.readerTextColor || '#E6E9EC'}
                              onChange={(e) =>
                                setPoemForm({
                                  ...poemForm,
                                  readerTextColor: e.target.value,
                                })
                              }
                              className="w-9 h-8 rounded cursor-pointer bg-transparent border border-[#6E7478]/35 p-0.5"
                            />
                            <input
                              type="text"
                              value={poemForm.readerTextColor || '#E6E9EC'}
                              onChange={(e) =>
                                setPoemForm({
                                  ...poemForm,
                                  readerTextColor: e.target.value,
                                })
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg bg-[#2F3845] border border-[#6E7478]/35 text-[#E6E9EC] text-xs"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] uppercase tracking-wider text-[#E6E9EC]/65 mb-1.5">
                            Cor da película
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={poemForm.readerOverlayColor || '#2F3845'}
                              onChange={(e) =>
                                setPoemForm({
                                  ...poemForm,
                                  readerOverlayColor: e.target.value,
                                })
                              }
                              className="w-9 h-8 rounded cursor-pointer bg-transparent border border-[#6E7478]/35 p-0.5"
                            />
                            <input
                              type="text"
                              value={poemForm.readerOverlayColor || '#2F3845'}
                              onChange={(e) =>
                                setPoemForm({
                                  ...poemForm,
                                  readerOverlayColor: e.target.value,
                                })
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg bg-[#2F3845] border border-[#6E7478]/35 text-[#E6E9EC] text-xs"
                            />
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] uppercase tracking-wider text-[#E6E9EC]/65 mb-1">
                          Opacidade da película:{' '}
                          <strong className="text-[#D4B47A]">
                            {Math.round(
                              (poemForm.readerOverlayOpacity ?? 0.45) * 100
                            )}
                            %
                          </strong>
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={0.95}
                          step={0.05}
                          value={poemForm.readerOverlayOpacity ?? 0.45}
                          onChange={(e) =>
                            setPoemForm({
                              ...poemForm,
                              readerOverlayOpacity: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[#D4B47A] cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs uppercase tracking-wider text-[#E6E9EC]/70 mb-2">
                      Texto da poesia (quebras de linha e estrofes preservadas)
                    </label>
                    <textarea
                      rows={12}
                      value={poemForm.content}
                      onChange={(e) =>
                        setPoemForm({ ...poemForm, content: e.target.value })
                      }
                      className="w-full px-4 py-3 rounded-lg bg-[#252D37] border border-[#6E7478]/35 text-[#E6E9EC] text-base leading-relaxed focus:outline-none focus:border-[#D4B47A]"
                      style={{
                        fontFamily: "'Cormorant Garamond', serif",
                        whiteSpace: 'pre-wrap',
                      }}
                      placeholder="Escreva seus versos exatamente como deseja exibi-los..."
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#6E7478]/20">
                  <button
                    type="button"
                    onClick={() => setEditingPoem(null)}
                    className="px-4 py-2 rounded-lg text-sm text-[#E6E9EC]/75 hover:text-[#E6E9EC] cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-6 py-2 rounded-lg text-sm font-medium cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: '#3A453B',
                      color: '#E6E9EC',
                      border: '1px solid rgba(212, 180, 122, 0.45)',
                    }}
                  >
                    <Check className="w-4 h-4 text-[#D4B47A]" />
                    {saving ? 'Salvando...' : 'Salvar poesia'}
                  </button>
                </div>
              </form>
            )}

            {/* ABA POESIAS: LISTAGEM */}
            {adminTab === 'poems' && !editingPoem && (
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                  <div>
                    <p className="text-sm text-[#E6E9EC]/70">
                      Rascunhos ficam ocultos para os visitantes e visíveis apenas
                      neste painel.
                    </p>
                    <p className="text-xs text-[#D4B47A]/90 mt-1 flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5" />
                      Total de visualizações:{' '}
                      <strong>
                        {poems.reduce((acc, p) => acc + (p.views || 0), 0)}
                      </strong>
                    </p>
                  </div>
                  <button
                    onClick={openNewPoem}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium cursor-pointer transition-colors"
                    style={{
                      backgroundColor: '#3A453B',
                      color: '#E6E9EC',
                      border: '1px solid rgba(212, 180, 122, 0.45)',
                    }}
                  >
                    <Plus className="w-4 h-4 text-[#D4B47A]" />
                    Nova poesia
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {poems.map((poem) => (
                    <div
                      key={poem.id}
                      className="flex gap-4 p-4 rounded-xl bg-[#2F3845]/75 border border-[#6E7478]/25 hover:border-[#D4B47A]/35 transition-colors"
                    >
                      <img
                        src={poem.cardImageUrl}
                        alt={poem.title}
                        className="w-20 h-28 object-cover rounded-lg flex-shrink-0 border border-[#6E7478]/30"
                      />
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <h3
                              className="text-xl truncate"
                              style={{
                                fontFamily: "'Cormorant Garamond', serif",
                              }}
                            >
                              {poem.title}
                            </h3>
                            <span
                              className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full flex-shrink-0 ${
                                poem.status === 'published'
                                  ? 'bg-[#3A453B] text-[#E6E9EC] border border-[#D4B47A]/40'
                                  : 'bg-[#6E7478]/25 text-[#E6E9EC]/75 border border-[#6E7478]/30'
                              }`}
                            >
                              {poem.status === 'published'
                                ? 'Publicado'
                                : 'Rascunho'}
                            </span>
                          </div>
                          <p className="text-xs text-[#E6E9EC]/55 line-clamp-2">
                            {poem.content}
                          </p>
                          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[#D4B47A]/80">
                            <Eye className="w-3 h-3" />
                            <span>
                              {poem.views || 0}{' '}
                              {(poem.views || 0) === 1
                                ? 'visualização'
                                : 'visualizações'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 pt-3 mt-2 border-t border-[#6E7478]/15">
                          <button
                            onClick={() => openEditPoem(poem)}
                            className="text-xs text-[#E6E9EC]/80 hover:text-[#D4B47A] flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Editar
                          </button>
                          <button
                            onClick={() => handleToggleStatus(poem)}
                            className="text-xs text-[#E6E9EC]/80 hover:text-[#D4B47A] flex items-center gap-1 cursor-pointer"
                          >
                            {poem.status === 'published' ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                Despublicar
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5" />
                                Publicar
                              </>
                            )}
                          </button>
                          <button
                            onClick={() => setPoemToDelete(poem)}
                            className="text-xs text-red-300/80 hover:text-red-300 flex items-center gap-1 ml-auto cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Excluir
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
              <h3
                className="text-2xl mb-2"
                style={{ fontFamily: "'Cormorant Garamond', serif" }}
              >
                Excluir poesia?
              </h3>
              <p className="text-sm text-[#E6E9EC]/75 mb-6">
                "{poemToDelete.title}" será removida permanentemente do seu
                universo poético.
              </p>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setPoemToDelete(null)}
                  className="px-4 py-2 text-sm text-[#E6E9EC]/75 hover:text-[#E6E9EC] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  onClick={confirmDeletePoem}
                  className="px-4 py-2 rounded-lg text-sm bg-red-900/60 border border-red-400/30 text-red-100 hover:bg-red-900/80 cursor-pointer"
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

  const pageBgColor = profile.themeColor || '#2F3845';

  if (!profileLoaded) {
    return (
      <div
        className="min-h-screen w-full flex items-center justify-center"
        style={{
          backgroundColor: '#2F3845',
          color: '#E6E9EC',
          fontFamily: "'Cormorant Garamond', serif",
        }}
      >
        <p className="text-lg tracking-widest opacity-60 animate-pulse">
          meu eu...
        </p>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen w-full transition-colors duration-500"
      style={{
        backgroundColor: pageBgColor,
        color: '#E6E9EC',
        fontFamily: "'Inter', sans-serif",
      }}
    >
      <section className="relative min-h-[82vh] w-full flex flex-col justify-between overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: `url(${profile.heroBgUrl})`,
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(180deg, rgba(20,25,30,0.18) 0%, rgba(20,25,30,0.28) 58%, ${pageBgColor} 100%)`,
          }}
        />

        <header className="relative z-10 w-full max-w-6xl mx-auto px-6 sm:px-10 py-7 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Star className="w-4 h-4 text-[#D4B47A]/90" />
            <span
              className="text-xl tracking-wide"
              style={{ fontFamily: "'Cormorant Garamond', serif" }}
            >
              meu eu
            </span>
          </div>

          <button
            onClick={() => setCurrentView('admin')}
            className="text-xs tracking-widest uppercase px-4 py-2 rounded-full border border-[#E6E9EC]/25 bg-[#2F3845]/40 hover:border-[#D4B47A]/70 hover:text-[#D4B47A] backdrop-blur-sm transition-all cursor-pointer flex items-center gap-2"
          >
            <Lock className="w-3 h-3" />
            Painel do Autor
          </button>
        </header>

        {(profile.heroStanza ?? DEFAULT_PROFILE.heroStanza) && (
          <div className="relative z-10 w-full max-w-2xl mx-auto px-6 pt-4 pb-2 text-center">
            <p
              className="text-base sm:text-lg md:text-xl italic leading-relaxed text-[#E6E9EC]/85"
              style={{
                fontFamily: "'Cormorant Garamond', serif",
                whiteSpace: 'pre-wrap',
              }}
            >
              {profile.heroStanza ?? DEFAULT_PROFILE.heroStanza}
            </p>
            <div
              className="w-10 h-px mx-auto mt-5 opacity-45"
              style={{ backgroundColor: '#D4B47A' }}
            />
          </div>
        )}

        <div className="relative z-10 w-full max-w-5xl mx-auto px-6 sm:px-10 py-14 md:py-24 flex flex-row items-center md:items-start gap-5 sm:gap-8 md:gap-12">
          <img
            src={profile.avatarUrl}
            alt={profile.displayName}
            className="w-24 h-24 sm:w-36 sm:h-36 md:w-44 md:h-44 rounded-full object-cover shadow-2xl border border-[#E6E9EC]/25 flex-shrink-0"
          />

          <div className="text-left max-w-xl">
            <h1
              className="text-3xl sm:text-5xl md:text-6xl font-normal tracking-wide mb-2 sm:mb-4"
              style={{
                fontFamily: "'Cormorant Garamond', serif",
                color: '#E6E9EC',
              }}
            >
              {profile.displayName}
            </h1>
            <p className="text-xs sm:text-base leading-relaxed font-light text-[#E6E9EC]/90">
              {profile.bio}
            </p>
          </div>
        </div>
      </section>

      <main
        className="w-full py-16 sm:py-24 px-6 sm:px-10 transition-colors duration-500"
        style={{ backgroundColor: pageBgColor }}
      >
        <div className="max-w-6xl mx-auto">
          {loading ? (
            <div className="text-center py-20 text-sm text-[#E6E9EC]/55 tracking-wide">
              Reunindo as cartas...
            </div>
          ) : publishedPoems.length === 0 ? (
            <div className="text-center py-20 text-sm text-[#E6E9EC]/55">
              Nenhuma poesia publicada ainda.
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-10">
              {publishedPoems.map((poem) => (
                <button
                  key={poem.id}
                  onClick={() => openPoemReader(poem)}
                  className="group text-center focus:outline-none cursor-pointer flex flex-col items-center"
                >
                  <div className="relative w-full max-w-[160px] aspect-[2/3] overflow-hidden rounded-sm border border-[#E6E9EC]/20 p-1 bg-[#262E39]/70 transition-all duration-500 ease-out group-hover:-translate-y-1.5 group-hover:border-[#D4B47A]/65 group-hover:shadow-[0_16px_32px_-12px_rgba(0,0,0,0.45)]">
                    <div className="w-full h-full overflow-hidden border border-[#E6E9EC]/15">
                      <img
                        src={poem.cardImageUrl}
                        alt={poem.title}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                      />
                    </div>
                  </div>

                  <h2
                    className="mt-2.5 text-sm sm:text-base font-normal tracking-wide text-[#E6E9EC]/90 group-hover:text-[#D4B47A] transition-colors duration-300"
                    style={{ fontFamily: "'Cormorant Garamond', serif" }}
                  >
                    {poem.title}
                  </h2>
                </button>
              ))}
            </div>
          )}
        </div>
      </main>

      <footer className="py-12 px-6 text-center border-t border-[#6E7478]/20">
        <p
          className="text-sm text-[#E6E9EC]/45 tracking-wide"
          style={{ fontFamily: "'Cormorant Garamond', serif" }}
        >
          © {new Date().getFullYear()} {profile.displayName} — Universo Poético
        </p>
      </footer>
    </div>
  );
}
