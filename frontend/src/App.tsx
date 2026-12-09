import React, { useCallback, useState, useEffect, useRef, startTransition } from 'react';
import { AnimatePresence } from 'motion/react';
import { Home, Sparkles, Search, User, Award, Moon, Sun, Bell, Users, MessageCircle, Phone, PhoneOff, Music, Video, Crown, BookOpen } from 'lucide-react';
import { ChatMessage, Bookmark, Note, InspirationCard, Religion, CommunityPost, Friend, DirectMessage, SpiritNotification } from './types';
import HomeView from './components/HomeView';
import ChatView from './components/ChatView';
import SearchView from './components/SearchView';
import ProfileView from './components/ProfileView';
import CommunityView from './components/CommunityView';
import InboxView from './components/InboxView';
import ChoirView from './components/ChoirView';
import VideoView from './components/Videoview';
import PricingView from './components/PricingView';
import SupportGate from './components/SupportGate';
import QuizModal from './components/QuizModal';
import InspirationModal from './components/InspirationModal';
import AuthView from './components/AuthView';
import LegalView, { LegalSection } from './components/LegalView';
import ErrorBoundary from './components/ErrorBoundary';
import { avatarFor } from './utils/avatar';
import { apiService } from './services/api';
import { generateLocalAiResponse } from './services/localAiService';
import { pusherService } from './services/pusherService';
import CallOverlay from './components/CallOverlay';

// URL de base UNIQUE de l'API Laravel — variable VITE_API_URL (voir .env.example).
// Convention : inclure le suffixe /api, sans slash final.
const API_BASE_URL = ((import.meta as any).env?.VITE_API_URL || 'http://localhost:8000/api').replace(/\/$/, '');

// ── Isolation des données par compte ─────────────────────────────────────
// Tous les états personnels (XP, série, favoris, journal, historique IA,
// messages privés, notifications) sont stockés dans le navigateur sous des
// clés rattachées à l'identifiant du compte connecté (suffixe « _u<id> »).
// Sans cela, deux comptes utilisés sur le même navigateur partageaient les
// mêmes données locales — c'était la cause principale du mélange de données
// entre comptes signalé par le rapport de test du 2026-12-04.
function currentStoredUserId(): string | null {
  try {
    const raw = localStorage.getItem('spirittalk_user');
    if (!raw) return null;
    const u = JSON.parse(raw);
    return u && u.id != null ? String(u.id) : null;
  } catch { return null; }
}

function scopedKey(base: string, uid: string | null): string {
  return uid ? `${base}_u${uid}` : base;
}

function readScoped<T>(base: string, uid: string | null, fallback: T): T {
  try {
    const raw = localStorage.getItem(scopedKey(base, uid));
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }
}

function todayStr(): string {
  return new Date().toISOString().split('T')[0];
}

// Conversion d'une publication renvoyée par le serveur (avec ses
// commentaires et leur auteur) vers le format affiché par le frontend.
function mapServerPost(item: any): CommunityPost {
  return {
    id: item.id.toString(),
    name: item.user?.name || 'Anonyme',
    username: item.user?.username || 'user',
    avatar: avatarFor(item.user?.name, item.user?.avatar),
    content: item.content,
    religion: item.user?.religion || 'Mixte',
    likes: item.likes || item.likes_count || 0,
    likedByMe: item.is_liked || false,
    time: new Date(item.created_at).toLocaleDateString('fr-FR'),
    images: item.images || undefined,
    videoUrl: item.video_url || undefined,
    verse_reference: item.verse_reference,
    verse_text: item.verse_text,
    comments: Array.isArray(item.comments) ? item.comments.map((c: any) => ({
      id: String(c.id),
      authorName: c.user?.name || 'Anonyme',
      authorAvatar: avatarFor(c.user?.name, c.user?.avatar),
      content: c.content,
      time: new Date(c.created_at).toLocaleDateString('fr-FR'),
    })) : [],
  };
}

const PRE_SEEDED_CHAT: ChatMessage[] = [
  {
    id: 'msg_initial',
    role: 'model',
    text: "Face à l'incertitude, n'oubliez pas que vous n'êtes jamais seul. Cette paix que vous cherchez réside déjà dans votre foi. Comment puis-je vous aider à explorer ce sentiment de sérénité aujourd'hui ?",
    timestamp: "10:00",
    scriptureQuote: {
      text: "Le Seigneur est ma lumière et mon salut ; de qui aurais-je crainte ?",
      reference: "Psaumes 27:1",
      source: "Bible"
    }
  },
  {
    id: 'msg_user_1',
    role: 'user',
    text: "Je me sens un peu anxieux concernant mon avenir professionnel.",
    timestamp: "10:02"
  },
  {
    id: 'msg_ai_2',
    role: 'model',
    text: "L'anxiété est souvent le reflet d'un désir de contrôle sur l'inconnu. Les textes nous rappellent de confier nos inquiétudes à une force plus grande. Voici une réflexion qui pourrait vous apaiser :",
    timestamp: "10:03",
    scriptureQuote: {
      text: "Ne vous inquiétez donc pas du lendemain ; car le lendemain aura soin de lui-même.",
      reference: "Matthieu 6:34",
      source: "Bible"
    }
  }
];

const PRE_SEEDED_POSTS: CommunityPost[] = [
  {
    id: 'post_1',
    name: "Samuel Koffi",
    username: "sam_koffi",
    avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=200",
    content: "Bonjour chers frères et sœurs ! Aujourd'hui, je médite sur l'importance du pardon dans nos communautés. Apprenons à nous réconcilier de la même façon que le Seigneur nous fait grâce chaque jour.",
    religion: "Chrétienne",
    likes: 12,
    likedByMe: false,
    time: "Il y a 2h",
    comments: [
      {
        id: 'comment_1_1',
        authorName: "Amina Diop",
        authorAvatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200",
        content: "Tellement vrai Samuel ! En Islam, la réconciliation et le fait de pardonner aux autres sont également de très grandes vertus bénies par le Miséricordieux.",
        time: "Il y a 1h"
      }
    ]
  },
  {
    id: 'post_2',
    name: "Amina Diop",
    username: "amina_diop",
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200",
    content: "Une merveilleuse matinée à tous ! Je partage ce sublime lever de soleil spirituel. Que la paix de Dieu enveloppe vos foyers et vos familles aujourd'hui.",
    religion: "Musulmane",
    likes: 24,
    likedByMe: true,
    time: "Il y a 4h",
    images: ["https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&q=80&w=600"],
    comments: []
  }
];

const PRE_SEEDED_NOTES: Note[] = [
  {
    id: 'note_silence',
    title: "Réflexion sur le Silence",
    content: "Le silence n'est pas une absence, c'est une présence totale. La prière commence là où les mots s'arrêtent...",
    date: "Hier",
    category: "Silence"
  },
  {
    id: 'note_gratitude',
    title: "Gratitude Quotidienne",
    content: "Reconnaître les petites bénédictions dans les moments de difficulté permet d'ouvrir les portes de l'abondance spirituelle...",
    date: "3 oct.",
    category: "Gratitude"
  }
];

const PRE_SEEDED_BOOKMARKS: Bookmark[] = [
  {
    id: 'bm_1',
    verseText: "C'est ainsi que Dieu vous facilite les signes, afin que vous raisonniez.",
    reference: "Coran, Al-Baqara 2:242",
    source: "Coran",
    savedAt: "Hier"
  },
  {
    id: 'bm_2',
    verseText: "L'amour est patient, il est plein de bonté; l'amour n'est point envieux...",
    reference: "1 Corinthiens 13:4",
    source: "Bible",
    savedAt: "Hier"
  }
];

export default function App() {
  const [user, setUser] = useState<any>(() => {
    const saved = localStorage.getItem('spirittalk_user');
    return saved ? JSON.parse(saved) : null;
  });

  // Identifiant du compte restauré au démarrage : sert à lire les états
  // locaux rattachés à CE compte (et à aucun autre).
  const [initialUid] = useState<string | null>(() => currentStoredUserId());

  // Retour de connexion sociale (Google / Facebook) : le serveur redirige
  // vers l'accueil avec ?social_token=... — on range le jeton et le profil
  // comme pour une connexion classique, puis on recharge sur une URL propre.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const socialToken = params.get('social_token');
    if (!socialToken) return;
    localStorage.setItem('spirittalk_token', socialToken);
    (async () => {
      try {
        const profile = await apiService.getProfile();
        if (profile && profile.email) {
          localStorage.setItem('spirittalk_user', JSON.stringify(profile));
          const currentSimulatedStr = localStorage.getItem('spirittalk_simulated_users');
          const currentSimulated = currentSimulatedStr ? JSON.parse(currentSimulatedStr) : [];
          const filtered = currentSimulated.filter((u: any) => u.email.toLowerCase() !== profile.email.toLowerCase());
          filtered.push(profile);
          localStorage.setItem('spirittalk_simulated_users', JSON.stringify(filtered));
        }
      } catch (e) { /* le rechargement ci-dessous reste sûr */ }
      window.location.replace(window.location.pathname);
    })();
  }, []);

  const [currentTab, setCurrentTab] = useState<'home' | 'community' | 'inbox' | 'chat' | 'search' | 'profile' | 'choir' | 'videos' | 'pricing' | 'legal'>('home');
  const [legalSection, setLegalSection] = useState<LegalSection>('cgu');
  const [inboxTarget, setInboxTarget] = useState<{ id: string; at: number } | null>(null);
  const [darkMode, setDarkMode] = useState<boolean>(false);
  // Ajoute cet état après les autres useState
    const [showNotifications, setShowNotifications] = useState(false);
    useEffect(() => {
    if (!showNotifications) return;
    const handler = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('[data-notif-panel]')) setShowNotifications(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showNotifications]);
  // ── APPELS : états partagés App ──────────────────────────────────────────
  const [activeCall, setActiveCall] = useState<{ peerId: string; mode: 'audio' | 'video' } | null>(null);
  const [callConnected, setCallConnected] = useState(false);

  // ── Flux média pour l'affichage caméra locale / distante ─────────────────
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const callDurationRef = useRef(0);

  // FIX : incomingCall est l'interface qui s'affiche chez le DESTINATAIRE
  const [incomingCall, setIncomingCall] = useState<{ peerId: string; mode: 'audio' | 'video'; signal: any } | null>(null);
  useEffect(() => {
    incomingCallRef.current = incomingCall;
  }, [incomingCall]);

  const peerConnectionRef = useRef<any>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const currentCallRef = useRef<{ peerId: string; mode: 'audio' | 'video' } | null>(null);
  const pendingCallRef = useRef<{ peerId: string; mode: 'audio' | 'video' } | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const incomingCallRef = useRef<{ peerId: string; mode: 'audio' | 'video'; signal: any } | null>(null);
  const ringtoneRef = useRef<HTMLAudioElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);

  const [posts, setPosts] = useState<CommunityPost[]>(() => {
    return readScoped<CommunityPost[]>('spirittalk_posts', initialUid, PRE_SEEDED_POSTS);
  });

  const [friends, setFriends] = useState<Friend[]>(() => {
    const parsed = readScoped<Friend[]>('spirittalk_friends', initialUid, []);
    return parsed.filter((f: Friend) => f.id && !f.id.toString().startsWith('friend_') && !f.id.toString().startsWith('user_'));
  });

  const [directMessages, setDirectMessages] = useState<DirectMessage[]>(() => {
    return readScoped<DirectMessage[]>('spirittalk_direct_messages', initialUid, []);
  });

  const [notifications, setNotifications] = useState<SpiritNotification[]>(() => {
    return readScoped<SpiritNotification[]>('spirittalk_notifications', initialUid, []);
  });

  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});

  const [xp, setXp] = useState<number>(() => {
    const local = readScoped<number | null>('spirittalk_xp', initialUid, null);
    return local !== null ? local : (user?.xp_points ?? 0);
  });

  const [streak, setStreak] = useState<number>(() => {
    return readScoped<number>('spirittalk_streak', initialUid, 0);
  });

  const [hasCheckedInToday, setHasCheckedInToday] = useState<boolean>(() => {
    try {
      return localStorage.getItem(scopedKey('spirittalk_checked_in_date', initialUid)) === todayStr();
    } catch { return false; }
  });

  const [bookmarks, setBookmarks] = useState<Bookmark[]>(() => {
    return readScoped<Bookmark[]>('spirittalk_bookmarks', initialUid, []);
  });

  const [notes, setNotes] = useState<Note[]>(() => {
    return readScoped<Note[]>('spirittalk_notes', initialUid, []);
  });

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => {
    return readScoped<ChatMessage[]>('spirittalk_chats', initialUid, []);
  });

  const [isQuizOpen, setIsQuizOpen] = useState(false);
  const [selectedInspiration, setSelectedInspiration] = useState<InspirationCard | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  // Retour depuis la page de paiement FedaPay : FedaPay redirige vers le site
  // avec ?id=<transaction>&status=<statut>. On mémorise le retour, on nettoie
  // l'URL et on ouvre la page Soutenir, qui revérifie l'état réel côté serveur
  // (le statut dans l'URL n'est jamais cru sur parole).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const returnId = params.get('id');
    const returnStatus = params.get('status');
    if (returnId && returnStatus) {
      try {
        sessionStorage.setItem('spirittalk_payment_return', JSON.stringify({ id: returnId, status: returnStatus }));
      } catch { /* stockage indisponible */ }
      window.history.replaceState({}, '', window.location.pathname);
      setCurrentTab('pricing');
    }
  }, []);

  // Persistance locale : toujours sous la clé du compte connecté, et
  // uniquement si les états en mémoire appartiennent bien à ce compte
  // (évite d'écrire les données du compte précédent lors d'un changement
  // de compte sans rechargement de page).
  const uid = user?.id != null ? String(user.id) : null;
  const statesOwnerRef = useRef<string | null>(initialUid);
  const canPersist = () => uid !== null && statesOwnerRef.current === uid;
  useEffect(() => { if (canPersist()) localStorage.setItem(scopedKey('spirittalk_xp', uid), JSON.stringify(xp)); }, [xp, uid]);
  useEffect(() => { if (canPersist()) localStorage.setItem(scopedKey('spirittalk_streak', uid), JSON.stringify(streak)); }, [streak, uid]);
  useEffect(() => { if (canPersist()) localStorage.setItem(scopedKey('spirittalk_checked_in_date', uid), hasCheckedInToday ? todayStr() : ''); }, [hasCheckedInToday, uid]);
  useEffect(() => { if (canPersist()) localStorage.setItem(scopedKey('spirittalk_bookmarks', uid), JSON.stringify(bookmarks)); }, [bookmarks, uid]);
  useEffect(() => { if (canPersist()) localStorage.setItem(scopedKey('spirittalk_notes', uid), JSON.stringify(notes)); }, [notes, uid]);
  useEffect(() => { if (canPersist()) localStorage.setItem(scopedKey('spirittalk_chats', uid), JSON.stringify(chatMessages)); }, [chatMessages, uid]);
  useEffect(() => { if (canPersist()) localStorage.setItem(scopedKey('spirittalk_posts', uid), JSON.stringify(posts)); }, [posts, uid]);
  useEffect(() => { if (canPersist()) localStorage.setItem(scopedKey('spirittalk_friends', uid), JSON.stringify(friends)); }, [friends, uid]);
  useEffect(() => { if (canPersist()) localStorage.setItem(scopedKey('spirittalk_direct_messages', uid), JSON.stringify(directMessages)); }, [directMessages, uid]);
  useEffect(() => { if (canPersist()) localStorage.setItem(scopedKey('spirittalk_notifications', uid), JSON.stringify(notifications)); }, [notifications, uid]);

  // Changement de compte (connexion / déconnexion sans rechargement de page) :
  // on recharge les états du NOUVEAU compte et on ne montre jamais ceux du
  // compte précédent. À la déconnexion, tout repart à zéro.
  const accountLoadedForRef = useRef<string | null>(initialUid);
  useEffect(() => {
    if (!user) {
      accountLoadedForRef.current = null;
      statesOwnerRef.current = null;
      setPosts(PRE_SEEDED_POSTS);
      setFriends([]);
      setDirectMessages([]);
      setNotifications([]);
      setUnreadCounts({});
      setXp(0);
      setStreak(0);
      setHasCheckedInToday(false);
      setBookmarks([]);
      setNotes([]);
      setChatMessages([]);
      return;
    }
    const key = String(user.id ?? user.email ?? 'me');
    if (accountLoadedForRef.current === key) return;
    accountLoadedForRef.current = key;
    statesOwnerRef.current = key;
    const scopedUid = user.id != null ? String(user.id) : null;
    setXp(readScoped<number>('spirittalk_xp', scopedUid, user.xp_points ?? 0));
    setStreak(readScoped<number>('spirittalk_streak', scopedUid, 0));
    setHasCheckedInToday(localStorage.getItem(scopedKey('spirittalk_checked_in_date', scopedUid)) === todayStr());
    setBookmarks(readScoped<Bookmark[]>('spirittalk_bookmarks', scopedUid, []));
    setNotes(readScoped<Note[]>('spirittalk_notes', scopedUid, []));
    setPosts(readScoped<CommunityPost[]>('spirittalk_posts', scopedUid, PRE_SEEDED_POSTS));
    setFriends(readScoped<Friend[]>('spirittalk_friends', scopedUid, []));
    setDirectMessages(readScoped<DirectMessage[]>('spirittalk_direct_messages', scopedUid, []));
    setNotifications(readScoped<SpiritNotification[]>('spirittalk_notifications', scopedUid, []));
    // Le serveur fait foi pour les favoris et le journal du compte
    // connecté — mais seulement quand il répond : null signifie
    // « injoignable » et l'état local du compte est alors conservé
    // (avant, une erreur réseau effaçait favoris et notes de l'écran).
    apiService.getBookmarks().then(list => { if (list) setBookmarks(list); }).catch(() => {});
    apiService.getNotes().then(list => { if (list) setNotes(list); }).catch(() => {});
    // XP : le total du SERVEUR remplace la copie locale (qui pouvait
    // contenir des points auto-attribués par d'anciennes versions).
    apiService.getProfile().then(p => {
      if (p && typeof p.xp_points === 'number') setXp(p.xp_points);
    }).catch(() => {});
  }, [user]);


  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  // Charger les unread counts depuis le backend au démarrage
  useEffect(() => {
    if (!user) return;
    apiService.getUnreadCounts().then(counts => {
      setUnreadCounts(counts);
    }).catch(() => {});
  }, [user]);

  // Notifications construites à partir de l'activité RÉELLE du compte :
  // demandes d'amitié reçues et messages non lus, tels que le serveur les
  // connaît. Avant ce correctif, les notifications ne naissaient que
  // d'événements reçus pendant la session ouverte — un compte avec de
  // l'activité en attente affichait « Aucune notification » (rapport v4).
  useEffect(() => {
    if (!user) return;
    setNotifications(prev => {
      const additions: SpiritNotification[] = [];
      friends.filter(f => f.status === 'pending_received').forEach(f => {
        const id = `notif_req_${f.id}`;
        if (!prev.some(n => n.id === id)) {
          additions.push({
            id,
            title: `Demande d'amitié de ${f.name}`,
            description: `${f.name} souhaite se connecter avec vous. (id:${f.id})`,
            time: "En attente",
            isRead: false,
            type: 'friend_request'
          });
        }
      });
      Object.entries(unreadCounts).forEach(([senderId, count]) => {
        if (!count) return;
        const id = `notif_msg_${senderId}`;
        if (!prev.some(n => n.id === id)) {
          const sender = friends.find(f => String(f.id) === String(senderId));
          additions.push({
            id,
            title: 'Nouveaux messages',
            description: `${sender?.name || 'Un membre'} vous a envoyé ${count} message${count > 1 ? 's' : ''} non lu${count > 1 ? 's' : ''}.`,
            time: "En attente",
            isRead: false,
            type: 'message'
          });
        }
      });
      return additions.length ? [...additions, ...prev] : prev;
    });
  }, [user, friends, unreadCounts]);

  // Charger l'historique du chat IA (une fois par utilisateur).
  // On part du cache local DU COMPTE (jamais celui d'un autre compte), puis
  // le serveur fait foi : sa réponse remplace l'historique, y compris quand
  // elle est vide (compte neuf = historique vierge). Si le serveur est
  // injoignable (null), on conserve le cache local du compte.
  const chatHistoryLoadedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (!user) {
      chatHistoryLoadedForRef.current = null;
      return;
    }
    const key = String(user.id ?? user.email ?? 'me');
    if (chatHistoryLoadedForRef.current === key) return;
    chatHistoryLoadedForRef.current = key;
    const scopedUid = user.id != null ? String(user.id) : null;
    setChatMessages(readScoped<ChatMessage[]>('spirittalk_chats', scopedUid, []));
    apiService.getChatHistory().then(history => {
      if (history !== null) {
        setChatMessages(history);
      }
    }).catch(() => {});
  }, [user]);

  // ── Durée de l'appel (utilisée pour le log dans la messagerie) ────────────
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (callConnected) {
      callDurationRef.current = 0;
      interval = setInterval(() => { callDurationRef.current += 1; }, 1000);
    }
    return () => { if (interval) clearInterval(interval); };
  }, [callConnected]);

  const formatCallDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  // ── Enregistre l'appel comme message dans la messagerie ──────────────────
  const handleLogCall = useCallback((peerId: string, mode: 'audio' | 'video', durationSec: number) => {
    const myId = String(user?.id || 'me');
    const missed = durationSec === 0;
    const text = missed
      ? (mode === 'video' ? '📹 Appel vidéo manqué' : '📞 Appel audio manqué')
      : (mode === 'video' ? `📹 Appel vidéo • ${formatCallDuration(durationSec)}` : `📞 Appel audio • ${formatCallDuration(durationSec)}`);

    const newMsg: DirectMessage = {
      id: `dm_call_${Date.now()}`,
      senderId: myId,
      recipientId: peerId,
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      readAt: null
    };
    setDirectMessages(prev => [...prev, newMsg]);
    void apiService.sendDirectMessage(peerId, text, undefined, undefined, undefined, mode);
  }, [user]);

  // ── handleEndCall déclaré tôt ─────────────────────────────────────────────
  const handleEndCall = useCallback(() => {
    const call = currentCallRef.current;
    if (call) {
      handleLogCall(call.peerId, call.mode, callDurationRef.current);
    }
    peerConnectionRef.current?.close();
    peerConnectionRef.current = null;
    localStreamRef.current?.getTracks().forEach(track => track.stop());
    localStreamRef.current = null;
    currentCallRef.current = null;
    pendingCallRef.current = null;
    setActiveCall(null);
    setCallConnected(false);
    setIncomingCall(null);
    setLocalStream(null);
    setRemoteStream(null);
    ringtoneRef.current?.pause();
    if (ringtoneRef.current) ringtoneRef.current.currentTime = 0;
    window.dispatchEvent(new CustomEvent('spirittalk_call_event', { detail: { type: 'call_ended' } }));
  }, [handleLogCall]);

  // Écouter le raccrochage émis par InboxView
  useEffect(() => {
    const handler = (e: any) => {
      if (e.detail?.type === 'hang_up') handleEndCall();
    };
    window.addEventListener('spirittalk_call_event', handler);
    return () => window.removeEventListener('spirittalk_call_event', handler);
  }, [handleEndCall]);

  // ── Marquer l'appel comme connecté (déclenche le décompte) ────────────────
  useEffect(() => {
    const handler = (e: any) => {
      if (e.detail?.type === 'call_accepted') setCallConnected(true);
      if (e.detail?.type === 'call_ended') setCallConnected(false);
    };
    window.addEventListener('spirittalk_call_event', handler);
    return () => window.removeEventListener('spirittalk_call_event', handler);
  }, []);

  // ── Accepter l'appel entrant ──────────────────────────────────────────────
  const handleAcceptCall = useCallback(async () => {
    const call = incomingCallRef.current;
    if (!call) return;
    const { peerId, signal, mode } = call;
    setIncomingCall(null);
    incomingCallRef.current = null;
    ringtoneRef.current?.pause();
    if (ringtoneRef.current) ringtoneRef.current.currentTime = 0;

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ 
        audio: { echoCancellation: true, noiseSuppression: true },
        video: mode === 'video' ? { width: 640, height: 480 } : false
      });
    } catch (e: any) {
      console.error('getUserMedia error:', e.name, e.message);
      if (e.name === 'NotAllowedError') {
        alert("Permission microphone refusée. Autorisez le microphone dans les paramètres du navigateur.");
      } else if (e.name === 'NotFoundError') {
        alert("Aucun microphone détecté.");
      } else {
        alert("Microphone inaccessible : " + e.message);
      }
      return;
    }

    try {
      localStreamRef.current = stream;
      setLocalStream(stream);
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      const pc = new RTCPeerConnection({ 
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' }
        ] 
      });
      peerConnectionRef.current = pc;
      stream.getTracks().forEach(track => pc.addTrack(track, stream));

      pc.onicecandidate = (event: RTCPeerConnectionIceEvent) => {
        if (event.candidate) {
          void apiService.sendCallSignal(peerId, event.candidate.toJSON(), 'ice-candidate');
        }
      };
      pc.ontrack = (event) => {
        setRemoteStream(event.streams[0]);
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = event.streams[0];
          void remoteVideoRef.current.play().catch(() => undefined);
        }
      };

      const decodedSdp = decodeURIComponent(escape(atob(signal.sdp)));
      const sessionDesc = new RTCSessionDescription({ type: signal.type, sdp: decodedSdp });
      await pc.setRemoteDescription(sessionDesc);

      for (const candidate of pendingCandidatesRef.current) {
        try { await pc.addIceCandidate(new RTCIceCandidate(candidate)); } catch {}
      }
      pendingCandidatesRef.current = [];

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await apiService.sendCallSignal(peerId, { sdp: btoa(unescape(encodeURIComponent(answer.sdp ?? ''))), type: answer.type }, 'answer');

      currentCallRef.current = { peerId, mode };
      setActiveCall({ peerId, mode });
      window.dispatchEvent(new CustomEvent('spirittalk_call_event', { detail: { type: 'call_accepted' } }));
    } catch (error: any) {
      console.warn('Could not answer call', error);
      alert("Erreur lors de la connexion : " + error.message);
      stream.getTracks().forEach(t => t.stop());
    }
  }, []);

  const handleDeclineCall = useCallback(() => {
    setIncomingCall(null);
    ringtoneRef.current?.pause();
    if (ringtoneRef.current) ringtoneRef.current.currentTime = 0;
  }, []);

  // ── Pusher : temps réel ───────────────────────────────────────────────────
  useEffect(() => {
    if (!user) return;

    const pusher = pusherService.initialize(
      (newMsg) => {
        const myId = String(user.id);
        const rawSenderId = String(newMsg.senderId);
        const rawRecipientId = String(newMsg.recipientId);

        if (rawSenderId === myId) return;
        if (rawRecipientId !== myId) return;

        const mappedMsg: DirectMessage = {
          id: newMsg.id ? String(newMsg.id) : `dm_pusher_${rawSenderId}_${Date.now()}`,
          senderId: rawSenderId,
          recipientId: myId,
          text: newMsg.text,
          images: newMsg.images,
          audioUrl: newMsg.audioUrl,
          audioDuration: newMsg.audioDuration,
          timestamp: newMsg.timestamp || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          readAt: null
        };

        startTransition(() => {
          setDirectMessages(prev => {
            if (prev.some(m => m.id === mappedMsg.id)) return prev;
            return [...prev, mappedMsg];
          });
          setUnreadCounts(prev => ({
            ...prev,
            [rawSenderId]: (prev[rawSenderId] || 0) + 1
          }));
        });
      },

      (newPost) => {
        if (newPost.username !== user.username) {
          setPosts(prev => {
            if (prev.some(p => p.id === newPost.id)) return prev;
            return [newPost as CommunityPost, ...prev];
          });
        }
      },

      (friendId, isTyping, liveText?: string) => {
        setFriends(prev => prev.map(f => f.id === String(friendId) ? { ...f, isTyping } : f));
        if ((window as any).__inboxSetLiveTyping) {
          (window as any).__inboxSetLiveTyping(String(friendId), liveText ?? '', isTyping);
        }
      },

      async (callPayload) => {
        if (!user) return;
        const myId = String(user.id);
        const peerId = String(callPayload.senderId);
        const targetId = String(callPayload.recipientId);

        if (peerId === myId) return;
        if (targetId !== myId) return;

        if (callPayload.type === 'offer') {
          setIncomingCall({
            peerId,
            mode: callPayload.signal?.callMode === 'video' ? 'video' : 'audio',
            signal: callPayload.signal
          });
          ringtoneRef.current?.play().catch(() => {});
          return;
        }

        if (callPayload.type === 'answer' && peerConnectionRef.current) {
          try {
            const decodedSdp = decodeURIComponent(escape(atob(callPayload.signal.sdp)));
            const sessionDesc = new RTCSessionDescription({ type: callPayload.signal.type, sdp: decodedSdp });
            await peerConnectionRef.current.setRemoteDescription(sessionDesc);
            for (const candidate of pendingCandidatesRef.current) {
              try { await peerConnectionRef.current.addIceCandidate(new RTCIceCandidate(candidate)); } catch {}
            }
            pendingCandidatesRef.current = [];
            window.dispatchEvent(new CustomEvent('spirittalk_call_event', { detail: { type: 'call_accepted' } }));
          } catch (err) {
            console.warn('Failed to set remote description from answer', err);
          }
        }

        if (callPayload.type === 'ice-candidate') {
          const pc = peerConnectionRef.current;
          if (pc && pc.remoteDescription) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(callPayload.signal));
            } catch {}
          } else {
            pendingCandidatesRef.current.push(callPayload.signal);
          }
        }
      }
    );

    return () => { if (pusher) pusher.disconnect(); };
  }, [user]);

  // Charger les messages privés depuis le backend : à la connexion, puis à
  // chaque ouverture de l'onglet Messagerie. Le serveur fait foi pour
  // l'historique complet ; seuls les messages locaux pas encore confirmés
  // par le serveur (envoi en cours) sont conservés en plus.
  const loadDirectMessagesFromServer = useCallback(async () => {
    try {
      const msgs = await apiService.getDirectMessages();
      if (msgs === null) return; // erreur réseau : on garde l'état actuel
      const normalized = msgs.map((m: any) => ({
        ...m,
        senderId: String(m.senderId || m.sender_id),
        recipientId: String(m.recipientId || m.recipient_id),
      }));
      setDirectMessages(prev => {
        const serverIds = new Set(normalized.map((m: any) => String(m.id)));
        const localOnly = prev.filter(m =>
          (m.id.startsWith('dm_msg_') || m.id.startsWith('dm_call_')) && !serverIds.has(m.id)
        );
        return [...normalized, ...localOnly];
      });
    } catch {}
  }, []);

  useEffect(() => {
    if (!user) return;
    void loadDirectMessagesFromServer();
  }, [user, loadDirectMessagesFromServer]);

  useEffect(() => {
    if (!user || currentTab !== 'inbox') return;
    void loadDirectMessagesFromServer();
  }, [currentTab, user, loadDirectMessagesFromServer]);

  // Charger posts backend
  useEffect(() => {
    if (!user) return;
    const loadBackendInspirations = async () => {
      try {
        const data = await apiService.getInspirations();
        if (data && Array.isArray(data)) {
          // Déduplication par identifiant normalisé : le même post ne
          // doit jamais apparaître deux fois dans le fil (rapport v4).
          const mapped = data.map(mapServerPost);
          setPosts(Array.from(new Map(mapped.map(p => [String(p.id), p])).values()));
        }
      } catch {}
    };
    loadBackendInspirations();
  }, [user]);

  // Charger amis depuis le backend
  useEffect(() => {
    if (!user) return;
    const fetchAndMergeUsers = async () => {
      try {
        const [backendUsers, friendships] = await Promise.all([
          apiService.getRegisteredUsers(),
          apiService.getFriendships()
        ]);

        const friendshipMap = new Map<string, string>();
        friendships.forEach((f: any) => {
          const key = (f.email || f.username || f.id?.toString() || '').toLowerCase();
          if (key) friendshipMap.set(key, f.status);
        });

        if (backendUsers && backendUsers.length > 0) {
          const friendsList = backendUsers
            .filter((bu: any) => {
              const isMe = bu.email === user.email || bu.username === user.username || bu.id?.toString() === user.id?.toString();
              return !isMe;
            })
            .map((bu: any): Friend => {
              const key = (bu.email || bu.username || bu.id?.toString() || '').toLowerCase();
              const status = (friendshipMap.get(key) || 'none') as Friend['status'];
              return {
                id: bu.id?.toString() || bu.username,
                name: bu.name,
                username: bu.username,
                email: bu.email,
                avatar: avatarFor(bu.name, bu.avatar),
                religion: bu.religion || 'Mixte',
                profession: bu.profession || "Fidèle de la Communauté",
                status,
                isOnline: bu.isOnline !== undefined ? bu.isOnline : (Math.random() > 0.4),
              };
            });
          setFriends(friendsList);
        }
      } catch {}
    };
    fetchAndMergeUsers();
  }, [user]);

  const handleSearchMembers = useCallback(async (query: string) => {
    if (!user) return;
    try {
      const [backendUsers, friendships] = await Promise.all([
        apiService.getRegisteredUsers(query),
        apiService.getFriendships()
      ]);

      const friendshipMap = new Map<string, string>();
      friendships.forEach((f: any) => {
        const key = (f.email || f.username || f.id?.toString() || '').toLowerCase();
        if (key) friendshipMap.set(key, f.status);
      });

      const source = (!backendUsers || backendUsers.length === 0) ? await apiService.getRegisteredUsers() : backendUsers;

      const friendsList = (source || [])
        .filter((bu: any) => {
          const isMe = bu.email === user.email || bu.username === user.username || bu.id?.toString() === user.id?.toString();
          return !isMe;
        })
        .map((bu: any): Friend => {
          const key = (bu.email || bu.username || bu.id?.toString() || '').toLowerCase();
          const status = (friendshipMap.get(key) || 'none') as Friend['status'];
          return {
            id: bu.id?.toString() || bu.username,
            name: bu.name,
            username: bu.username,
            email: bu.email,
            avatar: avatarFor(bu.name, bu.avatar),
            religion: bu.religion || 'Mixte',
            profession: bu.profession || "Fidèle de la Communauté",
            status,
            isOnline: bu.isOnline !== undefined ? bu.isOnline : (Math.random() > 0.4),
          };
        });
      setFriends(friendsList);
    } catch {}
  }, [user]);

  // Resynchronise l'affichage des XP sur le total du SERVEUR. Depuis le
  // correctif du rapport v4, le frontend ne s'attribue plus jamais de
  // points lui-même : chaque gain est décidé côté serveur (XpService),
  // et cette fonction relit le total officiel après une action.
  const syncXpFromServer = useCallback(() => {
    apiService.getProfile().then(p => {
      if (p && typeof p.xp_points === 'number') setXp(p.xp_points);
    }).catch(() => {});
  }, []);

  // Présence quotidienne : le serveur attribue +50 XP une seule fois
  // par jour (avant, tout était local : effacer le stockage du
  // navigateur permettait de regagner les points en boucle).
  const handleCheckIn = async () => {
    if (hasCheckedInToday) return;
    const res = await apiService.checkIn();
    if (!res) {
      alert("La présence n'a pas pu être enregistrée : le serveur ne répond pas. Vérifiez votre connexion, puis réessayez.");
      return;
    }
    setHasCheckedInToday(true);
    if (typeof res.total_xp === 'number') setXp(res.total_xp);
    if (res.xp_gained > 0) {
      setStreak(prev => prev + 1);
      alert("Présence enregistrée ! +50 XP octroyés. Que votre journée soit paisible.");
    } else {
      alert("Votre présence du jour est déjà enregistrée. Revenez demain !");
    }
  };

  const handleAddBookmark = (verseText: string, reference: string, source: string) => {
    if (bookmarks.some(bm => bm.verseText === verseText && bm.reference === reference)) return;
    const tempId = `bm_${Date.now()}`;
    const newBookmark: Bookmark = { id: tempId, verseText, reference, source, savedAt: "Aujourd'hui" };
    setBookmarks(prev => [newBookmark, ...prev]);
    // Persistance réelle côté serveur (le favori appartient au compte) ;
    // l'identifiant temporaire est remplacé par celui du serveur, et les
    // XP affichés sont relus depuis le serveur (le serveur attribue
    // +15, plafonné — le frontend ne s'attribue plus rien).
    void apiService.addBookmarkSimple(verseText, reference, source).then(saved => {
      if (saved && saved.id !== tempId) {
        setBookmarks(prev => prev.map(bm => bm.id === tempId ? saved : bm));
      }
      syncXpFromServer();
    }).catch(() => {});
  };

  const handleRemoveBookmark = (id: string) => {
    setBookmarks(prev => prev.filter(bm => bm.id !== id));
    if (/^\d+$/.test(id)) {
      void apiService.deleteBookmark(id).catch(() => {});
    }
  };

  const handleAddNote = (newNote: Omit<Note, 'id' | 'date'>) => {
    const tempId = `note_${Date.now()}`;
    const note: Note = { ...newNote, id: tempId, date: "Aujourd'hui" };
    setNotes(prev => [note, ...prev]);
    // Persistance réelle côté serveur (le journal appartient au compte) ;
    // XP relus depuis le serveur après l'enregistrement.
    void apiService.addNote(newNote.title, newNote.content, newNote.category).then(saved => {
      if (saved && saved.id !== tempId) {
        setNotes(prev => prev.map(n => n.id === tempId ? saved : n));
      }
      syncXpFromServer();
    }).catch(() => {});
  };

  const handleDeleteNote = (id: string) => {
    setNotes(prev => prev.filter(n => n.id !== id));
    if (/^\d+$/.test(id)) {
      void apiService.deleteNote(id).catch(() => {});
    }
  };

  const handleSendMessage = async (text: string) => {
    const userMsg: ChatMessage = {
      id: `msg_user_${Date.now()}`,
      role: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setChatMessages(prev => [...prev, userMsg]);
    // L'enregistrement du message de l'utilisateur déclenche
    // l'attribution des XP CÔTÉ SERVEUR (+15 plafonné par jour) : on
    // affiche le total officiel renvoyé, jamais un calcul local.
    void apiService.saveChatMessage(userMsg).then(res => {
      if (res && typeof res.total_xp === 'number') setXp(res.total_xp);
    }).catch(() => {});
    setIsGenerating(true);

    try {
      let data: any = null;
      let isSuccess = false;

      try {
        const response = await fetch(`${API_BASE_URL}/gemini/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: chatMessages, userMessage: text })
        });
        const contentType = response.headers.get("content-type");
        if (response.ok && contentType?.includes("application/json")) {
          data = await response.json();
          if (data?.text) isSuccess = true;
        }
      } catch {}

      if (!isSuccess) {
        const localRes = await generateLocalAiResponse(text, user?.religion);
        data = { text: localRes.text, scriptureQuote: localRes.scriptureQuote };
        isSuccess = true;
      }

      if (isSuccess && data) {
        const aiMsg: ChatMessage = {
          id: `msg_ai_${Date.now()}`,
          role: 'model',
          text: data.text,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          scriptureQuote: data.scriptureQuote
        };
        setChatMessages(prev => [...prev, aiMsg]);
        void apiService.saveChatMessage(aiMsg);
      }
    } catch (err: any) {
      const errorMsg: ChatMessage = {
        id: `msg_error_${Date.now()}`,
        role: 'model',
        text: `Désolé, une fluctuation m'empêche de répondre. ${err.message || ""}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setChatMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleNavigateToChatWithQuery = (prompt: string) => {
    setCurrentTab('chat');
    handleSendMessage(prompt);
  };

    const handleNotificationClick = () => {
    setShowNotifications(prev => !prev);
    // Marquer toutes comme lues
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
  };

  const handleUpdateProfile = async (updates: { name: string; email: string; religion: Religion; avatar: string; profession?: string; password?: string; currentPassword?: string }): Promise<boolean> => {
    // Changement de mot de passe : endpoint dédié, avec le mot de passe
    // actuel. En cas d'échec, on s'arrête avant de toucher au profil.
    let passwordChanged = false;
    if (updates.password) {
      if (!updates.currentPassword) {
        alert("Pour changer votre mot de passe, saisissez d'abord votre mot de passe actuel.");
        return false;
      }
      try {
        await apiService.changePassword(updates.currentPassword, updates.password);
        passwordChanged = true;
      } catch (e: any) {
        alert(e?.message || "Impossible de changer le mot de passe.");
        return false;
      }
    }
    const { password: _password, currentPassword: _currentPassword, ...profileUpdates } = updates;
    try {
      const result = await apiService.updateProfile(profileUpdates);
      const finalUser = result?.user ? result.user : { ...user, ...profileUpdates };
      setUser(finalUser);
      localStorage.setItem('spirittalk_user', JSON.stringify(finalUser));
      // Confirmation explicite — le rapport v4 notait qu'aucune
      // confirmation ne s'affichait après un changement de mot de passe.
      alert(passwordChanged
        ? "Mot de passe mis à jour avec succès ! Votre profil a également été enregistré."
        : "Profil spirituel mis à jour avec succès !");
      return true;
    } catch (e: any) {
      // Échec serveur : on resynchronise l'affichage sur la vérité du
      // serveur (sinon la copie locale optimiste laisse croire que le
      // changement est enregistré alors qu'il ne l'est pas), et on le
      // dit clairement à l'utilisateur au lieu de fermer en silence.
      try {
        const serverProfile = await apiService.getProfile();
        if (serverProfile) {
          setUser(serverProfile);
          localStorage.setItem('spirittalk_user', JSON.stringify(serverProfile));
        }
      } catch { /* on garde l'utilisateur courant */ }
      alert("La modification n'a pas pu être enregistrée. Vérifiez votre connexion, puis réessayez.");
      return false;
    }
  };

  const handleLogout = async () => {
    await apiService.logout();
    localStorage.removeItem('spirittalk_user');
    setUser(null);
  };

  // Crée une publication. Renvoie true seulement si le serveur l'a bien
  // enregistrée. Avant ce correctif, l'échec de l'envoi était avalé en
  // silence et la liste était ensuite remplacée par celle du serveur : une
  // publication refusée (par exemple une photo SANS texte, rejetée par la
  // validation « contenu obligatoire ») disparaissait sans aucun message.
  // Maintenant : le post temporaire est remplacé par le post réel renvoyé
  // par le serveur, et en cas d'échec il est retiré ET l'utilisateur est
  // prévenu (le composer garde son texte et ses photos pour réessayer).
  const handleCreatePost = async (content: string, images?: string[], videoUrl?: string, verse_reference?: string, verse_text?: string): Promise<boolean> => {
    const tempId = `post_${Date.now()}`;
    const newPost: CommunityPost = {
      id: tempId,
      name: user?.name || 'Chercheur anonyme',
      username: user?.username || 'me',
      avatar: user?.avatar || "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?q=80&w=200",
      content, religion: user?.religion || 'Mixte',
      likes: 0, likedByMe: false,
      time: "À l'instant",
      images, videoUrl, comments: [],
      verse_reference, verse_text
    };
    setPosts(prev => [newPost, ...prev]);

    try {
      const created = await apiService.createInspiration(content.trim(), verse_reference, verse_text,
        verse_reference ? (verse_reference.includes('Coran') ? 'Coran' : 'Bible') : undefined,
        images, videoUrl
      );
      if (!created || !created.id) throw new Error('Réponse serveur vide');
      const mapped = mapServerPost(created);
      setPosts(prev => prev.map(p => p.id === tempId ? mapped : p));
      syncXpFromServer();
      // Rafraîchissement de fond : on ne remplace toute la liste par celle
      // du serveur que si la publication créée y figure bien — sinon on
      // garde l'état courant, pour ne jamais faire disparaître un post
      // qui vient d'être enregistré.
      try {
        const data = await apiService.getInspirations();
        if (data && Array.isArray(data) && data.some((it: any) => String(it.id) === String(created.id))) {
          setPosts(data.map(mapServerPost));
        }
      } catch { /* le post créé reste affiché via le remplacement ci-dessus */ }
      return true;
    } catch (e) {
      setPosts(prev => prev.filter(p => p.id !== tempId));
      alert("La publication n'a pas pu être enregistrée. Vérifiez votre connexion, puis réessayez : votre texte et vos photos sont restés dans le cadre de publication.");
      return false;
    }
  };

  const handleLikePost = async (postId: string) => {
    setPosts(prev => prev.map(post => post.id === postId
      ? { ...post, likes: post.likedByMe ? Math.max(0, post.likes - 1) : post.likes + 1, likedByMe: !post.likedByMe }
      : post
    ));
    try { await apiService.likeInspiration(postId); } catch {}
  };

  const handleAddComment = async (postId: string, content: string) => {
    const tempId = `comment_${Date.now()}`;
    const newComment = {
      id: tempId,
      authorName: user.name || 'Chercheur anonyme',
      authorAvatar: avatarFor(user.name, user.avatar),
      content,
      time: "À l'instant"
    };
    setPosts(prev => prev.map(post => post.id === postId ? { ...post, comments: [...post.comments, newComment] } : post));
    // Persistance réelle côté serveur : sans cet appel, le commentaire
    // disparaissait au rechargement (bug signalé par le rapport de test).
    if (/^\d+$/.test(postId)) {
      try {
        const saved = await apiService.addInspirationComment(postId, content);
        if (saved) {
          const mapped = {
            id: String(saved.id),
            authorName: saved.user?.name || newComment.authorName,
            authorAvatar: saved.user?.avatar || newComment.authorAvatar,
            content: saved.content,
            time: "À l'instant"
          };
          setPosts(prev => prev.map(post => post.id === postId
            ? { ...post, comments: post.comments.map(c => c.id === tempId ? mapped : c) }
            : post));
        }
      } catch {}
    }
  };

  const playPusherPing = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.35);
    } catch {}
  };

  const setupWebRtc = useCallback(async (peerId: string, mode: 'audio' | 'video' = 'audio') => {
    if (!user) return;
    try {
      const constraints: MediaStreamConstraints = { audio: true };
      if (mode === 'video') constraints.video = { width: 640, height: 480 };
      const stream = await navigator.mediaDevices.getUserMedia(constraints).catch(async () => {
        return await navigator.mediaDevices.getUserMedia({ audio: true });
      });
      localStreamRef.current = stream;
      setLocalStream(stream);
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      const pc = new RTCPeerConnection({ iceServers: [{ urls: ['stun:stun.l.google.com:19302'] }] });
      peerConnectionRef.current = pc;
      stream.getTracks().forEach(track => pc.addTrack(track, stream));
      pc.onicecandidate = (event: RTCPeerConnectionIceEvent) => {
        if (event.candidate) void apiService.sendCallSignal(peerId, event.candidate.toJSON(), 'ice-candidate');
      };
      pc.ontrack = (event) => {
        setRemoteStream(event.streams[0]);
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = event.streams[0];
          void remoteVideoRef.current.play().catch(() => undefined);
        }
      };
      currentCallRef.current = { peerId, mode };
      setActiveCall({ peerId, mode });
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await apiService.sendCallSignal(peerId, { sdp: offer.sdp ? btoa(unescape(encodeURIComponent(offer.sdp))) : '', type: offer.type, callMode: mode }, 'offer');
    } catch (error) {
      console.warn('WebRTC setup failed', error);
      window.alert("Votre navigateur bloque l'accès au microphone.");
    }
  }, [user]);

  const handleStartCall = useCallback(async (friendId: string, mode: 'audio' | 'video' = 'audio') => {
    pendingCallRef.current = { peerId: friendId, mode };
    await new Promise(resolve => setTimeout(resolve, 500));
    await setupWebRtc(friendId, mode);
  }, [setupWebRtc]);

  const handleSendFriendRequest = async (friendId: string) => {
    setFriends(prev => prev.map(f => f.id === friendId ? { ...f, status: 'pending_sent' } : f));
    playPusherPing();
    try { await apiService.sendFriendRequest(friendId); } catch {}
  };

  const handleAcceptFriendRequest = async (friendId: string) => {
    setFriends(prev => prev.map(f => f.id === friendId ? { ...f, status: 'accepted', isOnline: true } : f));
    setNotifications(prev => prev.filter(n => !(n.type === 'friend_request' && n.description.includes(friendId))));
    const newNotif: SpiritNotification = {
      id: `notif_accept_${Date.now()}`,
      title: "Nouvelle fraternité établie !",
      description: `Vous êtes maintenant connecté avec ${friends.find(f => f.id === friendId)?.name || 'un fidèle'}.`,
      time: "À l'instant", isRead: false, type: 'friend_accept'
    };
    setNotifications(prev => [newNotif, ...prev]);
    try { await apiService.acceptFriendRequest(friendId); } catch {}
  };

  const handleRemoveFriend = async (friendId: string) => {
    setFriends(prev => prev.map(f => f.id === friendId ? { ...f, status: 'none' } : f));
    try { await apiService.removeFriend(friendId); } catch {}
  };

  const handleSendDirectMessage = async (recipientId: string, text?: string, images?: string[], audioUrl?: string, audioDuration?: string) => {
    const myId = String(user?.id || 'me');
    const newMsgId = `dm_msg_${Date.now()}`;
    const timestampStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const newMsg: DirectMessage = {
      id: newMsgId,
      senderId: myId,
      recipientId,
      text, timestamp: timestampStr, images, audioUrl, audioDuration, readAt: null
    };
    setDirectMessages(prev => [...prev, newMsg]);
    setUnreadCounts(prev => { const c = { ...prev }; delete c[recipientId]; return c; });
    try {
      await apiService.sendDirectMessage(String(recipientId), text, images, audioUrl, audioDuration);
    } catch {}
  };

  const handleSimulateTyping = async (recipientId: string) => {
    try {
      await apiService.sendTypingStatus(String(recipientId), true);
      setTimeout(() => apiService.sendTypingStatus(String(recipientId), false).catch(() => {}), 3000);
    } catch {}
    setFriends(prev => prev.map(f => f.id === recipientId ? { ...f, isTyping: true } : f));
    setTimeout(() => setFriends(prev => prev.map(f => f.id === recipientId ? { ...f, isTyping: false } : f)), 2000);
  };

  const callerName = incomingCall
    ? (friends.find(f => f.id === incomingCall.peerId)?.name || 'Appel entrant')
    : '';
  const callerAvatar = incomingCall
    ? (friends.find(f => f.id === incomingCall.peerId)?.avatar || '')
    : '';

  return (
    <>
      {!user && (
        <AuthView onAuthSuccess={(authenticatedUser) => {
          localStorage.setItem('spirittalk_user', JSON.stringify(authenticatedUser));
          setUser(authenticatedUser);
        }} />
      )}

      {user && <div>
        <div className="min-h-screen bg-cream-base dark:bg-charcoal-dark text-slate-800 dark:text-cream-base flex flex-col md:flex-row transition-colors duration-300">
          
          <audio ref={ringtoneRef} src="/ringtone.mp3" loop className="hidden"/>

          {/* Écran d'appel entrant */}
          {incomingCall && (
            <div className="fixed inset-0 z-[999] flex items-center justify-center bg-black/70 backdrop-blur-sm">
              <div className="bg-white dark:bg-charcoal-dark rounded-3xl p-8 text-center shadow-2xl space-y-6 max-w-xs w-full mx-4 border border-emerald-medium/20 animate-fade-in">
                <div className="relative mx-auto w-24 h-24">
                  {callerAvatar ? (
                    <img src={callerAvatar} alt={callerName} className="w-24 h-24 rounded-full object-cover border-4 border-emerald-medium/40" />
                  ) : (
                    <div className="w-24 h-24 rounded-full bg-emerald-medium/10 flex items-center justify-center">
                      <Phone className="w-10 h-10 text-emerald-medium" />
                    </div>
                  )}
                  <span className="absolute inset-0 rounded-full border-2 border-emerald-medium/40 animate-ping" />
                  <span className="absolute inset-[-8px] rounded-full border-2 border-emerald-medium/20 animate-ping [animation-delay:0.4s]" />
                  <span className="absolute inset-[-18px] rounded-full border border-emerald-medium/10 animate-ping [animation-delay:0.8s]" />
                </div>

                <div className="space-y-1">
                  <p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">
                    {incomingCall.mode === 'video' ? '📹 Appel vidéo entrant' : '📞 Appel audio entrant'}
                  </p>
                  <p className="font-serif text-2xl font-bold text-emerald-deep dark:text-cream-base">{callerName}</p>
                  <p className="text-xs text-slate-400">vous appelle...</p>
                </div>

                <div className="flex gap-8 justify-center pt-2">
                  <div className="flex flex-col items-center gap-2">
                    <button onClick={handleDeclineCall} className="p-5 rounded-full bg-red-500 hover:bg-red-600 text-white active:scale-95 transition-all shadow-lg" aria-label="Refuser l'appel">
                      <PhoneOff className="w-7 h-7" />
                    </button>
                    <span className="text-[10px] text-slate-400 font-medium uppercase tracking-wide">Refuser</span>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    <button onClick={handleAcceptCall} className="p-5 rounded-full bg-emerald-medium hover:bg-emerald-deep text-white active:scale-95 transition-all shadow-lg animate-pulse" aria-label="Décrocher l'appel">
                      <Phone className="w-7 h-7" />
                    </button>
                    <span className="text-[10px] text-emerald-medium font-bold uppercase tracking-wide">Décrocher</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeCall && (
            <CallOverlay
              peerName={friends.find(f => f.id === activeCall.peerId)?.name || 'Communauté SpiritTalk'}
              peerAvatar={friends.find(f => f.id === activeCall.peerId)?.avatar}
              mode={activeCall.mode}
              connected={callConnected}
              localStream={localStream}
              remoteStream={remoteStream}
              onHangUp={handleEndCall}
            />
          )}

          {/* Sidebar Desktop */}
          <aside className="hidden md:flex fixed left-0 top-0 bottom-0 w-20 flex-col items-center py-6 gap-8 border-r border-cream-darker dark:border-charcoal-light/10 bg-white/70 dark:bg-charcoal-card/70 backdrop-blur-md z-40">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-medium to-jewel-teal flex items-center justify-center font-serif text-white font-bold shadow-lg shadow-jewel-teal/30 shrink-0 text-sm">
              <span>S</span><span className="text-gold-bright">T</span>
            </div>

            <div className="flex-grow flex flex-col justify-center gap-6">
              {[
                { tab: 'home', icon: <Home className="w-5 h-5" />, title: 'Accueil' },
                { tab: 'community', icon: <Users className="w-5 h-5" />, title: 'Communauté' },
                { tab: 'inbox', icon: <MessageCircle className="w-5 h-5" />, title: 'Messagerie', badge: Object.values(unreadCounts).reduce((a, b) => a + b, 0) },
                { tab: 'chat', icon: <Sparkles className="w-5 h-5" />, title: 'Guidance IA' },
                { tab: 'choir', icon: <Music className="w-5 h-5" />, title: 'Chants Sacrés' },
                { tab: 'videos', icon: <Video className="w-5 h-5" />, title: 'Vidéos' },
                { tab: 'search', icon: <Search className="w-5 h-5" />, title: 'Rechercher' },
                { tab: 'profile', icon: <User className="w-5 h-5" />, title: 'Mon Profil' },
                { tab: 'pricing', icon: <Crown className="w-5 h-5" />, title: 'Aider l\'application' },
              ].map(({ tab, icon, title, badge }) => (
                <button
                  key={tab}
                  onClick={() => setCurrentTab(tab as any)}
                  className={`p-3 rounded-xl transition-all relative ${
                    currentTab === tab
                      ? "bg-gradient-to-br from-emerald-medium to-jewel-teal text-white dark:from-gold-bright dark:to-gold-muted dark:text-charcoal-dark shadow-lg shadow-jewel-teal/30 scale-110"
                      : "text-slate-400 hover:text-emerald-medium dark:hover:text-gold-bright hover:bg-cream-darker dark:hover:bg-charcoal-light/20"
                  }`}
                  title={title}
                >
                  {icon}
                  {badge && badge > 0 && (
                    <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[8px] font-black rounded-full px-1 min-w-[16px] text-center">
                      {badge}
                    </span>
                  )}
                </button>
              ))}
            </div>

            <button
              onClick={() => setDarkMode(prev => !prev)}
              className="p-3 text-slate-400 hover:text-emerald-medium dark:hover:text-gold-bright rounded-xl hover:bg-cream-darker dark:hover:bg-charcoal-light/20 transition-all"
              title="Changer de thème"
            >
              {darkMode ? <Sun className="w-5 h-5 text-gold-bright" /> : <Moon className="w-5 h-5" />}
            </button>
          </aside>

          {/* Main Content */}
          <div className="flex-grow md:pl-20 flex flex-col">
              <header className="sticky top-0 w-full z-40 bg-cream-base/80 dark:bg-charcoal-dark/85 backdrop-blur-md border-b border-cream-darker dark:border-charcoal-light/10">
                <div className="flex justify-between items-center px-4 md:px-8 h-16">
                <h1 className="font-serif text-xl md:text-2xl font-bold tracking-tight text-emerald-deep dark:text-gold-bright">SpiritTalk</h1>
                <div className="flex items-center gap-2">
                  <div className="hidden sm:flex items-center gap-1 bg-emerald-medium/5 dark:bg-charcoal-card px-3 py-1.5 rounded-lg border border-emerald-medium/10">
                    <Award className="w-3.5 h-3.5 text-gold-deep dark:text-gold-bright" />
                    <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-medium dark:text-cream-base/75">{xp} XP</span>
                  </div>
                  <button onClick={() => setDarkMode(prev => !prev)} className="md:hidden p-2 text-slate-500 dark:text-cream-base/60 hover:bg-cream-darker dark:hover:bg-charcoal-light/25 rounded-lg transition-colors">
                    {darkMode ? <Sun className="w-4 h-4 text-gold-bright" /> : <Moon className="w-4 h-4" />}
                  </button>

                  {/* ✅ Panneau notifications */}
                  <div className="relative" data-notif-panel>
                    <button
                      onClick={handleNotificationClick}
                      className="p-2 text-slate-500 dark:text-cream-base/60 hover:bg-cream-darker dark:hover:bg-charcoal-light/25 rounded-lg transition-colors relative"
                    >
                      <Bell className="w-4 h-4" />
                      {notifications.filter(n => !n.isRead).length > 0 && (
                        <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
                      )}
                    </button>

                    {showNotifications && (
                      <div className="absolute right-0 top-12 w-80 bg-white dark:bg-charcoal-card rounded-2xl shadow-2xl border border-cream-darker dark:border-charcoal-light/10 z-50 overflow-hidden">
                        <div className="p-4 border-b border-cream-darker dark:border-charcoal-light/10 flex justify-between items-center">
                          <h3 className="font-serif text-sm font-bold text-emerald-deep dark:text-cream-base">Notifications</h3>
                          <button onClick={() => setShowNotifications(false)} className="text-slate-400 text-xs hover:text-slate-600">Fermer</button>
                        </div>
                        <div className="max-h-80 overflow-y-auto">
                          {notifications.length === 0 ? (
                            <div className="p-6 text-center text-slate-400 text-xs italic">
                              Aucune notification pour l'instant 🕊️
                            </div>
                          ) : (
                            notifications.slice(0, 10).map(n => (
                              <div key={n.id} className={`p-4 border-b border-cream-darker dark:border-charcoal-light/5 hover:bg-cream-base dark:hover:bg-charcoal-dark/30 transition-colors ${!n.isRead ? 'bg-emerald-medium/5' : ''}`}>
                                <p className="text-xs font-bold text-emerald-deep dark:text-cream-base">{n.title}</p>
                                <p className="text-[11px] text-slate-500 dark:text-cream-base/60 mt-0.5">{n.description}</p>
                                <p className="text-[10px] text-slate-400 mt-1">{n.time}</p>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                </div>

                {/* Accès rapides en HAUT (mobile) — demande de Marilyne du
                    2026-12-05 : la barre du bas ne garde que 3 onglets
                    (Accueil, Guide, Lecture) ; les autres fonctions vivent
                    ici, en boutons étiquetés sous l'en-tête. */}
                <div className="md:hidden flex gap-2 px-4 pb-3 overflow-x-auto no-scrollbar">
                  {[
                    { tab: 'community', icon: <Users className="w-4 h-4" />, label: 'Communauté' },
                    { tab: 'inbox', icon: <MessageCircle className="w-4 h-4" />, label: 'Messages', badge: Object.values(unreadCounts).reduce((a, b) => a + b, 0) },
                    { tab: 'choir', icon: <Music className="w-4 h-4" />, label: 'Chants' },
                    { tab: 'videos', icon: <Video className="w-4 h-4" />, label: 'Vidéos' },
                    { tab: 'profile', icon: <User className="w-4 h-4" />, label: 'Profil' },
                    { tab: 'pricing', icon: <Crown className="w-4 h-4" />, label: 'Aider' },
                  ].map(({ tab, icon, label, badge }) => (
                    <button
                      key={tab}
                      onClick={() => setCurrentTab(tab as any)}
                      className={`relative flex items-center gap-1.5 px-3 py-2 rounded-full border text-[11px] font-bold whitespace-nowrap transition-all active:scale-95 ${
                        currentTab === tab
                          ? "bg-gradient-to-br from-emerald-medium to-jewel-teal text-white border-transparent shadow-md shadow-jewel-teal/25"
                          : "bg-white/70 dark:bg-charcoal-card/70 text-slate-500 dark:text-cream-base/70 border-cream-darker dark:border-charcoal-light/15 hover:text-emerald-medium dark:hover:text-gold-bright"
                      }`}
                    >
                      {icon}
                      <span>{label}</span>
                      {badge && badge > 0 && (
                        <span className="bg-red-500 text-white text-[8px] font-black rounded-full px-1 min-w-[14px] text-center">
                          {badge}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </header>

                  <main className="flex-grow p-4 md:p-8 max-w-[1000px] mx-auto w-full">
                    <ErrorBoundary key={currentTab}>
                      {currentTab === 'home' && (
                        <HomeView user={user} xp={xp} streak={streak} onOpenQuiz={() => setIsQuizOpen(true)} onSelectInspiration={setSelectedInspiration} onBookmark={handleAddBookmark} onSyncXP={(total?: number) => { if (typeof total === 'number') setXp(total); else syncXpFromServer(); }} onNavigateToChatWithQuery={handleNavigateToChatWithQuery} posts={posts} onAddPost={handleCreatePost} onLikePost={handleLikePost} />
                      )}
                      {currentTab === 'community' && (
                        <CommunityView user={user} posts={posts} friends={friends} notifications={notifications} onAddPost={handleCreatePost} onLikePost={handleLikePost} onAddComment={handleAddComment} onSendFriendRequest={handleSendFriendRequest} onAcceptFriendRequest={handleAcceptFriendRequest} onRemoveFriend={handleRemoveFriend} onClearNotification={(notifId) => setNotifications(prev => prev.filter(n => n.id !== notifId))} onNavigateToChat={(friendId?: string) => { if (friendId) setInboxTarget({ id: friendId, at: Date.now() }); setCurrentTab('inbox'); }} onSearchMembers={handleSearchMembers} />
                      )}
                      {currentTab === 'inbox' && (
                        <InboxView
                          user={user}
                          friends={friends}
                          messages={directMessages}
                          unreadCounts={unreadCounts}
                          targetFriendId={inboxTarget?.id}
                          targetNonce={inboxTarget?.at}
                          onSendMessage={handleSendDirectMessage}
                          onSimulateTyping={handleSimulateTyping}
                          onSelectFriend={(friendId) => {
                            setUnreadCounts(prev => { const c = { ...prev }; delete c[friendId]; return c; });
                          }}
                          onStartCall={handleStartCall}
                        />
                      )}
                      {currentTab === 'chat' && (
                        <ChatView messages={chatMessages} onSendMessage={handleSendMessage} onBookmark={handleAddBookmark} isGenerating={isGenerating} />
                      )}
                      {currentTab === 'choir' && (
                      <ChoirView user={user} />
                      )}
                      {currentTab === 'videos' && (
                        <VideoView />
                      )}
                      {currentTab === 'search' && (
                        <SearchView onBookmark={handleAddBookmark} onNavigateToChatWithQuery={handleNavigateToChatWithQuery} />
                      )}
                      {currentTab === 'pricing' && (
                        <PricingView user={user} />
                      )}
                      {currentTab === 'profile' && (
                        <ProfileView user={user} xp={xp} streak={streak} bookmarks={bookmarks} notes={notes} onCheckIn={handleCheckIn} onRemoveBookmark={handleRemoveBookmark} onAddNote={handleAddNote} onDeleteNote={handleDeleteNote} onNavigateToChatWithQuery={handleNavigateToChatWithQuery} hasCheckedInToday={hasCheckedInToday} onUpdateProfile={handleUpdateProfile} onLogout={handleLogout} />
                      )}
                      {currentTab === 'legal' && (
                        <LegalView initialSection={legalSection} />
                      )}
                    </ErrorBoundary>
                  </main>

                  {/* Pied de page : liens légaux (CGU, confidentialité,
                      mentions légales) — absents avant ce correctif. */}
                  <footer className="px-4 pt-2 pb-24 md:pb-8 text-center">
                    <div className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-[10px] font-semibold text-slate-400 dark:text-cream-base/40">
                      <button onClick={() => { setLegalSection('cgu'); setCurrentTab('legal'); }} className="hover:text-emerald-medium dark:hover:text-gold-bright hover:underline">Conditions d'utilisation</button>
                      <button onClick={() => { setLegalSection('confidentialite'); setCurrentTab('legal'); }} className="hover:text-emerald-medium dark:hover:text-gold-bright hover:underline">Confidentialité</button>
                      <button onClick={() => { setLegalSection('mentions'); setCurrentTab('legal'); }} className="hover:text-emerald-medium dark:hover:text-gold-bright hover:underline">Mentions légales</button>
                    </div>
                  </footer>

          </div>

          {/* Bottom Nav Mobile — 3 onglets seulement (demande de Marilyne
              du 2026-12-05) : les fonctions cœur. Les autres accès sont
              en haut, sous l'en-tête (voir « Accès rapides »). */}
          <nav className="md:hidden fixed bottom-0 w-full z-50 flex justify-around items-center h-20 pb-safe bg-cream-base/90 dark:bg-charcoal-card/90 backdrop-blur-md border-t border-cream-darker dark:border-charcoal-light/10 shadow-lg">
            {[
              { tab: 'home', icon: <Home className="w-5 h-5 mb-1" />, label: 'Accueil' },
              { tab: 'chat', icon: <Sparkles className="w-5 h-5 mb-1" />, label: 'Guide' },
              { tab: 'search', icon: <BookOpen className="w-5 h-5 mb-1" />, label: 'Lecture' },
            ].map(({ tab, icon, label }) => (
              <button
                key={tab}
                onClick={() => setCurrentTab(tab as any)}
                className={`flex flex-col items-center justify-center p-2 text-xs font-semibold relative ${currentTab === tab ? "text-emerald-deep dark:text-gold-bright" : "text-slate-400 hover:text-slate-600"}`}
              >
                {icon}
                <span className="text-[10px] tracking-wide font-medium">{label}</span>
              </button>
            ))}
          </nav>

          <>
            <SupportGate
              userId={uid}
              suppressed={isQuizOpen || !!activeCall || !!incomingCall || currentTab === 'pricing'}
            />
            {isQuizOpen && (
              <QuizModal isOpen={isQuizOpen} onClose={() => setIsQuizOpen(false)} onQuizComplete={(xpGained, result) => { if (!hasCheckedInToday) { setHasCheckedInToday(true); setStreak(prev => prev + 1); } if (result) { void apiService.saveQuizScore(result.score, result.totalQuestions, result.theme, result.source).then((res: any) => { if (typeof res?.total_xp === 'number') { setXp(res.total_xp); } else { syncXpFromServer(); } if (res?.already_completed_today) { alert("Vous avez déjà complété le quiz aujourd'hui : ses points ne sont comptés qu'une fois par jour. Revenez demain !"); } }).catch(() => {}); } }} />
            )}
            {selectedInspiration && (
              <InspirationModal card={selectedInspiration} onClose={() => setSelectedInspiration(null)} onBookmark={handleAddBookmark} />
            )}
          </>
        </div>
      </div>}
    </>
  );
}