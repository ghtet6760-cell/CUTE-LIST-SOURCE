import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Home, Search, Video, Camera, MessageCircle, User, Plus, Heart, MessageSquare,
  Bell, Settings, Shield, Upload, Download, Trash2, Users, Lock, Globe,
  Image as ImageIcon, Send, ChevronLeft, MoreVertical, Paperclip, Smile,
  Mic, Phone, Video as VideoIcon, CheckCheck, Copy, X, UserPlus, Hash,
  Play, Pause, FileVideo, Sparkles
} from 'lucide-react';
import './index.css';
import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import { onAuthStateChanged, signOut, updateProfile } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp, collection, query, where, onSnapshot, addDoc, updateDoc, deleteDoc, writeBatch } from 'firebase/firestore';
import { auth, db } from './firebase';
import AuthGate from './AuthGate';

const DB_NAME = 'pixel-vault-media';
const STORE = 'videos';
const CHAT_STORE = 'chatFiles';
const GIF_STORE = 'gifs';
const POST_STORE = 'postMedia';

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const read = (key, fallback) => { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; } };
const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));

function openMediaDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 3);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const name of [STORE, CHAT_STORE, GIF_STORE, POST_STORE]) {
        if (!db.objectStoreNames.contains(name)) {
          db.createObjectStore(name, { keyPath: 'id' });
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function mediaAction(mode, item, storeName = STORE) {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode === 'getAll' ? 'readonly' : 'readwrite');
    const store = tx.objectStore(storeName);
    const req = mode === 'put' ? store.put(item) : mode === 'delete' ? store.delete(item) : store.getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [page, setPage] = useState('Home');
  const [viewedProfile, setViewedProfile] = useState(null);
  const [tab, setTab] = useState('Public');
  const [posts, setPosts] = useState(() => read('pv_posts', []));
  const [liked, setLiked] = useState(() => read('pv_liked', []));
  const [showPost, setShowPost] = useState(false);
  const [caption, setCaption] = useState('');
  const [privacy, setPrivacy] = useState('Public');
  const [postMedia, setPostMedia] = useState(null);
  const [postMediaUrl, setPostMediaUrl] = useState('');
  const [postMediaUrls, setPostMediaUrls] = useState({});
  const [profilePhoto, setProfilePhoto] = useState(() => read('cute_profile_photo', ''));
  const [profileCover, setProfileCover] = useState(() => read('cute_profile_cover', ''));
  const postMediaRef = useRef(null);
  const photoCaptureRef = useRef(null);
  const videoCaptureRef = useRef(null);
  const avatarRef = useRef(null);
  const avatarCameraRef = useRef(null);
  const coverRef = useRef(null);
  const [videos, setVideos] = useState([]);
  const [videoBusy, setVideoBusy] = useState(false);
  const [activeVideo, setActiveVideo] = useState(null);
  const [commentsFor, setCommentsFor] = useState(null);
  const [commentText, setCommentText] = useState('');
  const [code, setCode] = useState('');
  const [friendCode, setFriendCode] = useState(() => read('pv_friend_code', `PV-${Math.random().toString(36).slice(2, 8).toUpperCase()}`));
  const [friendRequests, setFriendRequests] = useState(() => read('pv_requests', []));
  const [friends, setFriends] = useState(() => read('pv_friends', []));
  const [conversations, setConversations] = useState(() => read('pv_conversations', [
    { id: 'welcome', name: 'CUTE LISTS', initials: 'PV', kind: 'System', preview: 'Welcome to your private space.', unread: 0 }
  ]));
  const [activeChat, setActiveChat] = useState('welcome');
  const [chatOpen, setChatOpen] = useState(false);
  const [messages, setMessages] = useState(() => read('pv_messages', { welcome: [{ id: 'hello', text: 'Welcome to CUTE LISTS Chat. Your messages are saved on this device in this demo.', time: Date.now(), mine: false, seen: true }] }));
  const [chatFileUrls, setChatFileUrls] = useState({});
  const [messageText, setMessageText] = useState('');
  const [showNewChat, setShowNewChat] = useState(false);
  const [newChatName, setNewChatName] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [showStickerPicker, setShowStickerPicker] = useState(false);
  const [toast, setToast] = useState('');
  const videoRef = useRef(null);
  const fileRef = useRef(null);
  const [showGifCreator, setShowGifCreator] = useState(false);
  const [gifPhotos, setGifPhotos] = useState([]);
  const [gifText, setGifText] = useState('');
  const [gifSticker, setGifSticker] = useState('❤️');
  const [gifSpeed, setGifSpeed] = useState(5);
  const [gifPreview, setGifPreview] = useState('');
  const [savedGifs, setSavedGifs] = useState([]);
  const [showGifGallery, setShowGifGallery] = useState(false);
  const [gifBusy, setGifBusy] = useState(false);
  const [chatActionId, setChatActionId] = useState(null);
  const [settingsModal, setSettingsModal] = useState('');
  const [appearance, setAppearance] = useState(() => read('cute_appearance', 'dark'));
  const [displayNameDraft, setDisplayNameDraft] = useState('');
  const [storageInfo, setStorageInfo] = useState(null);
  const [callUi, setCallUi] = useState(null);
  const [callMuted, setCallMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [incomingCall, setIncomingCall] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [localStream, setLocalStream] = useState(null);
  const peerRef = useRef(null);
  const localStreamRef = useRef(null);
  const callUnsubsRef = useRef([]);
  const pendingIceRef = useRef([]);
  const localCallVideoRef = useRef(null);
  const remoteCallVideoRef = useRef(null);

  const chatFileRef = useRef(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async currentUser => {
      setUser(currentUser);

      if (currentUser) {
        try {
          const profileRef = doc(db, 'users', currentUser.uid);
          const existing = await getDoc(profileRef);

          await setDoc(profileRef, {
            uid: currentUser.uid,
            email: currentUser.email || '',
            displayName: currentUser.displayName || '',
            friendCode,
            createdAt: existing.exists()
              ? existing.data().createdAt || serverTimestamp()
              : serverTimestamp(),
            updatedAt: serverTimestamp()
          }, { merge: true });

          await setDoc(doc(db, 'friendCodes', friendCode), {
            uid: currentUser.uid,
            displayName: currentUser.displayName || currentUser.email || 'CUTE USER'
          }, { merge: true });

          await setDoc(doc(db, 'publicProfiles', currentUser.uid), {
            uid: currentUser.uid,
            displayName: currentUser.displayName || 'CUTE USER',
            friendCode,
            updatedAt: serverTimestamp()
          }, { merge: true });

          console.log('Firebase profile and friend code synced');
        } catch (error) {
          console.error('Profile sync failed:', error);
          setToast('Profile sync failed. Check Firestore Rules and connection.');
        }
      }

      setAuthReady(true);
    });

    return unsubscribe;
  }, [friendCode]);


  // Live Firestore social data: public, own and friends' posts
  useEffect(() => {
    if (!user?.uid) return;

    let publicPosts = [];
    let ownPosts = [];
    const friendPosts = new Map();
    const friendStops = [];
    const commentStops = new Map();
    const likeStops = new Map();

    const publish = () => {
      const merged = new Map();
      [...publicPosts, ...ownPosts, ...[...friendPosts.values()].flat()]
        .forEach(post => merged.set(post.id, post));

      const postList = [...merged.values()].sort((a, b) =>
        (b.createdAt?.toMillis?.() || b.createdAt || 0) -
        (a.createdAt?.toMillis?.() || a.createdAt || 0)
      );

      setPosts(postList);

      const activeIds = new Set(postList.map(post => post.id));

      for (const [postId, stop] of commentStops) {
        if (!activeIds.has(postId)) {
          stop();
          commentStops.delete(postId);
        }
      }

      for (const [postId, stop] of likeStops) {
        if (!activeIds.has(postId)) {
          stop();
          likeStops.delete(postId);
        }
      }

      postList.forEach(post => {
        if (!likeStops.has(post.id)) {
          const stopLike = onSnapshot(
            collection(db, 'posts', post.id, 'likes'),
            snap => {
              const hasLiked = snap.docs.some(d => d.id === user.uid);
              setLiked(current => hasLiked
                ? (current.includes(post.id) ? current : [...current, post.id])
                : current.filter(id => id !== post.id)
              );
            },
            err => console.error('Like listener:', err)
          );
          likeStops.set(post.id, stopLike);
        }

        if (!commentStops.has(post.id)) {
          const stop = onSnapshot(
            collection(db, 'posts', post.id, 'comments'),
            snap => {
              const comments = snap.docs
                .map(d => ({ id: d.id, ...d.data() }))
                .sort((a, b) =>
                  (a.createdAt?.toMillis?.() || a.createdAt || 0) -
                  (b.createdAt?.toMillis?.() || b.createdAt || 0)
                );

              setPosts(current => current.map(item =>
                item.id === post.id ? { ...item, comments } : item
              ));
            },
            err => console.error('Comment listener:', err)
          );
          commentStops.set(post.id, stop);
        }
      });
    };

    const stopPublic = onSnapshot(
      query(collection(db, 'posts'), where('privacy', '==', 'Public')),
      snap => {
        publicPosts = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        publish();
      },
      err => {
        console.error('Public feed listener:', err);
        notify('Could not load public feed');
      }
    );

    const stopOwn = onSnapshot(
      query(collection(db, 'posts'), where('ownerUid', '==', user.uid)),
      snap => {
        ownPosts = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        publish();
      },
      err => console.error('Own posts listener:', err)
    );

    // One query per friend: Firestore Rules can verify each friend's access.
    (friends || []).forEach(friend => {
      if (!friend?.uid || friend.uid === user.uid) return;

      const stop = onSnapshot(
        query(
          collection(db, 'posts'),
          where('ownerUid', '==', friend.uid),
          where('privacy', 'in', ['Public', 'Friends Only'])
        ),
        snap => {
          friendPosts.set(
            friend.uid,
            snap.docs
              .map(d => ({ id: d.id, ...d.data() }))
              .filter(post =>
                post.privacy === 'Friends Only' ||
                post.privacy === 'Public'
              )
          );
          publish();
        },
        err => console.error('Friend feed listener:', friend.uid, err)
      );

      friendStops.push(stop);
    });

    publish();

    return () => {
      stopPublic();
      stopOwn();
      friendStops.forEach(stop => stop());
      commentStops.forEach(stop => stop());
      likeStops.forEach(stop => stop());
      commentStops.clear();
      likeStops.clear();
    };
  }, [user?.uid, friends]);

  useEffect(() => {
    if (!user?.uid) return;
    return onSnapshot(
      query(collection(db, 'friendRequests'), where('toUid', '==', user.uid)),
      snap => setFriendRequests(snap.docs.map(d => ({
        id: d.id,
        code: d.data().fromCode || '',
        name: d.data().fromName || 'CUTE USER',
        status: d.data().status || 'pending',
        fromUid: d.data().fromUid,
        toUid: d.data().toUid
      })).filter(r => r.status === 'pending')),
      err => {
        console.error('Friend request listener:', err);
        notify('Could not load friend requests');
      }
    );
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid) return;
    return onSnapshot(
      query(collection(db, 'friendships'), where('members', 'array-contains', user.uid)),
      async snap => {
        const list = await Promise.all(snap.docs.map(async d => {
          const otherUid = (d.data().members || []).find(id => id !== user.uid);
          if (!otherUid) return null;
          const profile = await getDoc(doc(db, 'publicProfiles', otherUid));
          return {
            id: otherUid,
            uid: otherUid,
            name: profile.exists()
              ? profile.data().displayName || profile.data().email || 'Friend'
              : 'Friend',
            code: profile.exists() ? profile.data().friendCode || '' : '',
            status: 'Friends'
          };
        }));
        setFriends(list.filter(Boolean));
      },
      err => {
        console.error('Friend list listener:', err);
        notify('Could not load friends');
      }
    );
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid) return;
    return onSnapshot(
      query(collection(db, 'chats'), where('members', 'array-contains', user.uid)),
      snap => {
        const online = snap.docs.map(d => {
          const data = d.data();
          const otherUid = (data.members || []).find(id => id !== user.uid);
          const friend = friends.find(f => f.uid === otherUid);
          return {
            id: d.id,
            name: friend?.name || data.memberNames?.[otherUid] || 'Friend',
            initials: (friend?.name || 'FR').slice(0, 2).toUpperCase(),
            kind: 'Online',
            preview: data.lastMessage || 'Start a conversation',
            unread: 0,
            online: true,
            friendUid: otherUid
          };
        });
        setConversations(current => {
          const local = current.filter(c => !c.online && c.id !== 'welcome');
          return [...online, ...local];
        });
      },
      error => console.error('Online chat list:', error)
    );
  }, [user?.uid, friends]);


  useEffect(() => {
    document.documentElement.dataset.cuteTheme = appearance;
    save('cute_appearance', appearance);
  }, [appearance]);

  const nav = [['Home', Home], ['Explore', Search], ['Vault', Video], ['Chat', MessageCircle], ['Profile', User]];
  const activeConversation = conversations.find(c => c.id === activeChat) || conversations[0];

  useEffect(() => {
    if (!user?.uid) return;
    const q = query(
      collection(db, 'calls'),
      where('calleeUid', '==', user.uid),
      where('status', '==', 'ringing')
    );
    return onSnapshot(q, snap => {
      const incoming = snap.docs.find(d => d.data().callerUid !== user.uid);
      setIncomingCall(incoming ? { id: incoming.id, ...incoming.data() } : null);
    }, err => console.error('Incoming call listener:', err));
  }, [user?.uid]);

  useEffect(() => {
    if (localCallVideoRef.current && localStream) {
      localCallVideoRef.current.srcObject = localStream;
    }
    if (remoteCallVideoRef.current && remoteStream) {
      remoteCallVideoRef.current.srcObject = remoteStream;
    }
  }, [localStream, remoteStream, callUi]);

  useEffect(() => {
    if (!callUi || callUi.status !== 'connected') {
      setCallSeconds(0);
      return;
    }
    const started = callUi.startedAt || Date.now();
    const update = () => setCallSeconds(Math.max(0, Math.floor((Date.now() - started) / 1000)));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [callUi?.id, callUi?.status, callUi?.startedAt]);

  function toggleCallMute() {
    const next = !callMuted;
    localStreamRef.current?.getAudioTracks().forEach(track => { track.enabled = !next; });
    setCallMuted(next);
  }

  function toggleCallCamera() {
    const next = !cameraOff;
    localStreamRef.current?.getVideoTracks().forEach(track => { track.enabled = !next; });
    setCameraOff(next);
  }

  function clearCallResources() {
    callUnsubsRef.current.forEach(fn => {
      try { fn(); } catch {}
    });
    callUnsubsRef.current = [];
    pendingIceRef.current = [];
    if (peerRef.current) {
      try { peerRef.current.close(); } catch {}
      peerRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => track.stop());
      localStreamRef.current = null;
    }
    setLocalStream(null);
    setRemoteStream(null);
    setCallUi(null);
    setCallMuted(false);
    setCameraOff(false);
    setCallSeconds(0);
  }

  async function addOrQueueIceCandidate(pc, candidateData) {
    if (pc.remoteDescription) {
      await pc.addIceCandidate(new RTCIceCandidate(candidateData));
    } else {
      pendingIceRef.current.push(candidateData);
    }
  }

  async function endCall() {
    const id = callUi?.id;
    if (id) {
      try {
        await updateDoc(doc(db, 'calls', id), {
          status: 'ended',
          endedAt: serverTimestamp()
        });
      } catch (e) {
        console.error('End call:', e);
      }
    }
    clearCallResources();
  }

  async function startCall(type) {
    if (!user?.uid || !activeConversation?.online || !activeConversation?.friendUid) {
      notify('Calls are available only in an online friend chat');
      return;
    }
    if (callUi || !navigator.mediaDevices?.getUserMedia) {
      notify('Camera and microphone are not available');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: type === 'video'
      });
      localStreamRef.current = stream;
      setLocalStream(stream);

      const callRef = doc(collection(db, 'calls'));
      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
      });
      peerRef.current = pc;

      stream.getTracks().forEach(track => pc.addTrack(track, stream));
      pc.ontrack = event => {
        const received = event.streams?.[0] || new MediaStream([event.track]);
        setRemoteStream(received);
      };
      pc.onicecandidate = async event => {
        if (event.candidate) {
          try {
            await addDoc(collection(db, 'calls', callRef.id, 'callerCandidates'), event.candidate.toJSON());
          } catch (e) { console.error('Caller ICE:', e); }
        }
      };

      await setDoc(callRef, {
        callerUid: user.uid,
        callerName: user.displayName || user.email || 'CUTE USER',
        calleeUid: activeConversation.friendUid,
        calleeName: activeConversation.name || 'Friend',
        type,
        status: 'ringing',
        createdAt: serverTimestamp()
      });

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await updateDoc(callRef, {
        offer: { type: offer.type, sdp: offer.sdp }
      });

      setCallUi({
        id: callRef.id,
        type,
        status: 'ringing',
        peerName: activeConversation.name,
        role: 'caller'
      });

      callUnsubsRef.current.push(onSnapshot(callRef, async snap => {
        if (!snap.exists()) return;
        const data = snap.data();
        if (data.answer && pc.signalingState === 'have-local-offer') {
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
            const queuedCandidates = pendingIceRef.current.splice(0);
            for (const candidateData of queuedCandidates) {
              try {
                await pc.addIceCandidate(new RTCIceCandidate(candidateData));
              } catch (iceError) {
                console.error('Queued ICE candidate:', iceError);
              }
            }
            setCallUi(v => v ? { ...v, status: 'connected', startedAt: Date.now() } : v);
          } catch (e) { console.error('Apply answer:', e); }
        }
        if (data.status === 'ended' || data.status === 'rejected') {
          notify(data.status === 'rejected' ? 'Call declined' : 'Call ended');
          clearCallResources();
        }
      }));

      callUnsubsRef.current.push(onSnapshot(
        collection(db, 'calls', callRef.id, 'calleeCandidates'),
        snap => snap.docChanges().forEach(change => {
          if (change.type === 'added') {
            addOrQueueIceCandidate(pc, change.doc.data()).catch(console.error);
          }
        })
      ));
    } catch (e) {
      console.error('Start call:', e);
      clearCallResources();
      notify('Could not start call. Check camera and microphone permissions.');
    }
  }

  async function acceptCall() {
    if (!incomingCall || !user?.uid) return;
    const call = incomingCall;
    try {
      const callRef = doc(db, 'calls', call.id);
      const snap = await getDoc(callRef);
      if (!snap.exists() || snap.data().status !== 'ringing') {
        setIncomingCall(null);
        notify('This call is no longer available');
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: call.type === 'video'
      });
      localStreamRef.current = stream;
      setLocalStream(stream);

      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
      });
      peerRef.current = pc;
      stream.getTracks().forEach(track => pc.addTrack(track, stream));
      pc.ontrack = event => {
        const received = event.streams?.[0] || new MediaStream([event.track]);
        setRemoteStream(received);
      };
      pc.onicecandidate = async event => {
        if (event.candidate) {
          try {
            await addDoc(collection(db, 'calls', call.id, 'calleeCandidates'), event.candidate.toJSON());
          } catch (e) { console.error('Callee ICE:', e); }
        }
      };

      await pc.setRemoteDescription(new RTCSessionDescription(snap.data().offer));
      callUnsubsRef.current.push(onSnapshot(
        collection(db, 'calls', call.id, 'callerCandidates'),
        candidateSnap => candidateSnap.docChanges().forEach(change => {
          if (change.type === 'added') {
            addOrQueueIceCandidate(pc, change.doc.data()).catch(console.error);
          }
        })
      ));

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await updateDoc(callRef, {
        answer: { type: answer.type, sdp: answer.sdp },
        status: 'active',
        acceptedAt: serverTimestamp()
      });

      setCallUi({
        id: call.id,
        type: call.type,
        status: 'connected',
        startedAt: Date.now(),
        peerName: call.callerName || 'Friend',
        role: 'callee'
      });
      callUnsubsRef.current.push(onSnapshot(callRef, snap => {
        if (!snap.exists()) return;
        const status = snap.data().status;
        if (status === 'ended' || status === 'rejected') {
          notify(status === 'rejected' ? 'Call declined' : 'Call ended');
          clearCallResources();
        }
      }));
      setIncomingCall(null);
    } catch (e) {
      console.error('Accept call:', e);
      clearCallResources();
      notify('Could not answer. Check camera and microphone permissions.');
    }
  }

  async function rejectCall() {
    if (!incomingCall?.id) return;
    try {
      await updateDoc(doc(db, 'calls', incomingCall.id), {
        status: 'rejected',
        endedAt: serverTimestamp()
      });
    } catch (e) { console.error('Reject call:', e); }
    setIncomingCall(null);
  }


  useEffect(() => {
    if (!user?.uid || !activeConversation?.online) return;
    return onSnapshot(
      collection(db, 'chats', activeChat, 'messages'),
      snap => {
        const onlineMessages = snap.docs.map(d => {
          const data = d.data();
          return {
            id: d.id,
            ...data,
            time: data.createdAt?.toMillis?.() || data.createdAt || Date.now(),
            mine: data.senderUid === user.uid,
            seen: true
          };
        }).sort((a, b) => a.time - b.time);
        setMessages(p => {
          const localAttachments = (p[activeChat] || []).filter(m => m.attachmentId && !onlineMessages.some(remote => remote.id === m.id));
          return { ...p, [activeChat]: [...onlineMessages, ...localAttachments].sort((a, b) => a.time - b.time) };
        });
      },
      error => {
        console.error('Chat messages listener:', error);
        notify('Could not load chat messages');
      }
    );
  }, [user?.uid, activeChat, activeConversation?.online]);

  const currentMessages = messages[activeChat] || [];

  useEffect(() => { save('pv_posts', posts); }, [posts]);
  useEffect(() => { save('pv_liked', liked); }, [liked]);
  useEffect(() => { save('pv_friend_code', friendCode); }, [friendCode]);
  useEffect(() => { save('pv_requests', friendRequests); }, [friendRequests]);
  useEffect(() => { save('pv_friends', friends); }, [friends]);
  useEffect(() => { save('pv_conversations', conversations); }, [conversations]);
  useEffect(() => { save('pv_messages', messages); }, [messages]);
  useEffect(() => {
    let urls = [];
    (async () => {
      try {
        const items = await mediaAction('getAll');
        const mapped = items.sort((a,b) => b.createdAt-a.createdAt).map(v => { const url = URL.createObjectURL(v.blob); urls.push(url); return { ...v, url }; });
        setVideos(mapped);
      } catch { notify('Video storage is not available on this device.'); }
    })();
    return () => urls.forEach(URL.revokeObjectURL);
  }, []);
  useEffect(() => {
    let urls = [];
    (async () => {
      try {
        const items = await mediaAction('getAll', null, GIF_STORE);
        const mapped = items.sort((a,b) => b.createdAt-a.createdAt).map(item => {
          const url = URL.createObjectURL(item.blob);
          urls.push(url);
          return { ...item, url };
        });
        setSavedGifs(mapped);
      } catch (error) {
        console.error('GIF gallery load failed:', error);
        notify('GIF Gallery could not load');
      }
    })();
    return () => urls.forEach(URL.revokeObjectURL);
  }, []);

  useEffect(() => {
    let urls = {};
    let active = true;
    (async () => {
      try {
        const items = await mediaAction('getAll', null, CHAT_STORE);
        if (!active) return;
        for (const item of items) {
          if (item.blob) urls[item.id] = URL.createObjectURL(item.blob);
        }
        setChatFileUrls(urls);
      } catch (error) {
        console.error('Chat media load failed:', error);
        notify('Chat media could not be loaded');
      }
    })();
    return () => {
      active = false;
      Object.values(urls).forEach(URL.revokeObjectURL);
    };
  }, []);

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2600); return () => clearTimeout(t); }, [toast]);
  useEffect(() => {
    let active = true; const urls = {};
    (async () => { try { const items = await mediaAction('getAll', null, POST_STORE); if (!active) return; for (const item of items) if (item.blob) urls[item.id] = URL.createObjectURL(item.blob); setPostMediaUrls(urls); } catch (e) { console.error('Post media load failed', e); } })();
    return () => { active = false; Object.values(urls).forEach(URL.revokeObjectURL); };
  }, []);
  function notify(text) { setToast(text); }
  function choosePostMedia(file) {
    if (!file) return;
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) return notify('Choose an image or video');
    if (file.size > 80 * 1024 * 1024) return notify('Media must be under 80 MB');
    if (postMediaUrl) URL.revokeObjectURL(postMediaUrl);
    setPostMedia(file); setPostMediaUrl(URL.createObjectURL(file));
  }

  async function chooseProfilePhoto(file) {
    if (!file || !file.type.startsWith('image/')) return notify('Choose an image');
    try {
      const img = new Image(); const temp = URL.createObjectURL(file);
      await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; img.src = temp; });
      const canvas = document.createElement('canvas'); const scale = Math.min(1, 480 / Math.max(img.width, img.height));
      canvas.width = Math.round(img.width * scale); canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height); URL.revokeObjectURL(temp);
      const data = canvas.toDataURL('image/jpeg', 0.72);
      if (data.length > 180000) return notify('Photo is too large; choose a smaller image');
      setProfilePhoto(data); save('cute_profile_photo', data); notify('Profile photo saved on this device');
      try { await setDoc(doc(db, 'publicProfiles', user.uid), { uid: user.uid, photoURL: data }, { merge: true }); } catch (e) { console.warn('Profile photo cloud sync unavailable', e); notify('Photo saved locally; online sync is blocked by Firebase rules'); }
    } catch (e) { console.error(e); notify('Could not load this photo'); }
  }

  async function chooseProfileCover(file) {
    if (!file || !file.type.startsWith('image/')) return notify('Choose an image');
    try {
      const img = new Image();
      const temp = URL.createObjectURL(file);
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = temp;
      });
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(temp);
      const data = canvas.toDataURL('image/jpeg', 0.68);
      if (data.length > 450000) return notify('Cover image is too large');
      setProfileCover(data);
      save('cute_profile_cover', data);
      try {
        await setDoc(doc(db, 'publicProfiles', user.uid), {
          uid: user.uid,
          coverURL: data,
          updatedAt: serverTimestamp()
        }, { merge: true });
        notify('Cover photo saved and synced');
      } catch (error) {
        console.warn('Cover sync unavailable:', error);
        notify('Cover photo saved on this device; cloud sync unavailable');
      }
    } catch (error) {
      console.error(error);
      notify('Could not load cover photo');
    }
  }

  async function saveAccountSettings() {
    const name = displayNameDraft.trim();
    if (!name) return notify('Please enter a display name');
    try {
      await updateProfile(auth.currentUser, { displayName: name });
      await setDoc(doc(db, 'users', auth.currentUser.uid), {
        uid: auth.currentUser.uid,
        email: auth.currentUser.email || '',
        displayName: name,
        photoURL: profilePhoto || '',
        friendCode,
        updatedAt: serverTimestamp()
      }, { merge: true });
      await setDoc(doc(db, 'publicProfiles', auth.currentUser.uid), {
        uid: auth.currentUser.uid,
        displayName: name,
        photoURL: profilePhoto || '',
        friendCode,
        updatedAt: serverTimestamp()
      }, { merge: true });
      setUser({ ...auth.currentUser, displayName: name });
      setSettingsModal('');
      notify('Account name updated');
    } catch (error) {
      console.error('Account update failed:', error);
      notify('Could not update account. Check connection.');
    }
  }

  async function loadStorageInfo() {
    try {
      const [videoItems, gifItems, chatItems, postItems] = await Promise.all([
        mediaAction('getAll', null, STORE),
        mediaAction('getAll', null, GIF_STORE),
        mediaAction('getAll', null, CHAT_STORE),
        mediaAction('getAll', null, POST_STORE)
      ]);
      const all = [...videoItems, ...gifItems, ...chatItems, ...postItems];
      setStorageInfo({
        videos: videoItems.length,
        gifs: gifItems.length,
        chatFiles: chatItems.length,
        postMedia: postItems.length,
        bytes: all.reduce((sum, item) => sum + (item.size || item.blob?.size || 0), 0)
      });
    } catch (error) {
      console.error('Storage summary failed:', error);
      notify('Could not read local storage');
    }
  }

  function openSettings(name) {
    setSettingsModal(name);
    if (name === 'Account') setDisplayNameDraft(user?.displayName || '');
    if (name === 'Storage') loadStorageInfo();
  }


  async function addPost() {
    if ((!caption.trim() && !postMedia) || !user?.uid) return notify('Write something or add a photo/video');
    try {
      let mediaId = '';
      if (postMedia) { mediaId = uid(); await mediaAction('put', { id: mediaId, name: postMedia.name, type: postMedia.type, size: postMedia.size, createdAt: Date.now(), blob: postMedia }, POST_STORE); const mediaUrl = URL.createObjectURL(postMedia); setPostMediaUrls(p => ({ ...p, [mediaId]: mediaUrl })); }
      await addDoc(collection(db, 'posts'), {
        ownerUid: user.uid,
        authorName: user.displayName || user.email || 'CUTE USER',
        authorPhoto: profilePhoto || '',
        text: caption.trim(),
        mediaId,
        mediaType: postMedia?.type || '',
        privacy,
        createdAt: Date.now()
      });
      setCaption(''); setPostMedia(null); if (postMediaUrl) URL.revokeObjectURL(postMediaUrl); setPostMediaUrl('');
      setShowPost(false);
      notify(postMedia ? 'Post published; media is saved on this device' : 'Post published online');
    } catch (error) {
      console.error('Publish post failed:', error);
      notify('Post failed: ' + (error.code || error.message || 'Unknown error'));
    }
  }

  async function deletePost(id) {
    const post = posts.find(x => x.id === id);
    if (!post || post.ownerUid !== user?.uid) {
      notify('You can delete only your own posts');
      return;
    }
    try {
      await deleteDoc(doc(db, 'posts', id));
      setLiked(p => p.filter(x => x !== id));
      setCommentsFor(null);
      notify('Post deleted');
    } catch (error) {
      console.error('Delete post failed:', error);
      notify('Could not delete post');
    }
  }

  async function toggleLike(id) {
    if (!user?.uid) return;
    const likeRef = doc(db, 'posts', id, 'likes', user.uid);
    try {
      const existing = await getDoc(likeRef);
      if (existing.exists()) {
        await deleteDoc(likeRef);
        setLiked(p => p.filter(x => x !== id));
      } else {
        await setDoc(likeRef, {
          uid: user.uid,
          createdAt: Date.now()
        });
        setLiked(p => p.includes(id) ? p : [...p, id]);
      }
    } catch (error) {
      console.error('Like failed:', error);
      notify('Like could not be saved');
    }
  }

  async function addComment(id) {
    if (!commentText.trim() || !user?.uid) return;
    try {
      const comment = {
        uid: user.uid,
        authorName: user.displayName || user.email || 'CUTE USER',
        text: commentText.trim(),
        createdAt: Date.now()
      };
      await addDoc(collection(db, 'posts', id, 'comments'), comment);
      setPosts(p => p.map(x => x.id === id
        ? { ...x, comments: [...(x.comments || []), { ...comment, id: uid() }] }
        : x
      ));
      setCommentText('');
      notify('Comment added online');
    } catch (error) {
      console.error('Comment failed:', error);
      notify('Comment could not be saved');
    }
  }

  async function addVideo(e) {
    const files = [...(e.target.files || [])].filter(f =>
      f.type.startsWith('image/') || f.type.startsWith('video/')
    );
    if (!files.length) return;
    setVideoBusy(true);
    try {
      for (const file of files) {
        const item = {
          id: uid(), name: file.name, size: file.size,
          type: file.type, createdAt: Date.now(), blob: file
        };
        await mediaAction('put', item);
        setVideos(v => [{ ...item, url: URL.createObjectURL(file) }, ...v]);
      }
      notify(`${files.length} photo/video saved on this device`);
    } catch (error) {
      console.error('Vault import failed:', error);
      notify('Could not save media. Check device storage.');
    }
    setVideoBusy(false);
    e.target.value = '';
  }

  async function removeVideo(v) {
    await mediaAction('delete', v.id);
    URL.revokeObjectURL(v.url);
    setVideos(p => p.filter(x => x.id !== v.id));
    if (activeVideo?.id === v.id) setActiveVideo(null);
    notify('Media removed');
  }
  function copyCode() { navigator.clipboard?.writeText(friendCode).then(() => notify('Friend code copied')).catch(() => notify(`Your code: ${friendCode}`)); }
  async function requestFriend() {
    const value = code.trim().toUpperCase();
    if (!value || !user?.uid) return;

    if (value === friendCode) {
      notify('You cannot add your own code');
      return;
    }
    if (friends.some(f => f.code === value)) {
      notify('Already friends with this user');
      return;
    }

    try {
      const target = await getDoc(doc(db, 'friendCodes', value));
      if (!target.exists()) {
        notify('Friend code not found');
        return;
      }

      const targetUid = target.data().uid;
      if (!targetUid || targetUid === user.uid) {
        notify('Invalid friend code');
        return;
      }

      await addDoc(collection(db, 'friendRequests'), {
        fromUid: user.uid,
        toUid: targetUid,
        fromCode: friendCode,
        toCode: value,
        fromName: user.displayName || user.email || 'CUTE USER',
        status: 'pending',
        createdAt: Date.now()
      });

      setCode('');
      notify('Friend request sent online');
    } catch (error) {
      console.error('Friend request failed:', error);
      notify('Could not send request. Check connection and Rules.');
    }
  }

  async function requestMemberFriend() {
    const targetUid = viewedProfile?.uid;
    if (!user?.uid || !targetUid || targetUid === user.uid) return;

    if (friends.some(f => f.uid === targetUid)) {
      notify('Already friends with this member');
      return;
    }

    try {
      const targetSnap = await getDoc(doc(db, 'publicProfiles', targetUid));
      if (!targetSnap.exists()) {
        notify('Member profile is unavailable');
        return;
      }

      const target = targetSnap.data();
      if (!target.friendCode) {
        notify('This member has no friend code yet');
        return;
      }

      await addDoc(collection(db, 'friendRequests'), {
        fromUid: user.uid,
        toUid: targetUid,
        fromCode: friendCode,
        toCode: target.friendCode,
        fromName: user.displayName || user.email || 'CUTE USER',
        status: 'pending',
        createdAt: Date.now()
      });

      notify('Friend request sent');
    } catch (error) {
      console.error('Member friend request failed:', error);
      notify('Could not send friend request: ' + (error.code || error.message));
    }
  }

  async function acceptFriendRequest(r) {
    if (!r?.id || !user?.uid || !r.fromUid) return;

    try {
      const pair = [user.uid, r.fromUid].sort();
      const batch = writeBatch(db);

      batch.update(doc(db, 'friendRequests', r.id), {
        status: 'accepted',
        updatedAt: Date.now()
      });

      batch.set(doc(db, 'friendships', pair.join('_')), {
        members: pair,
        requestId: r.id,
        createdAt: Date.now()
      });

      await batch.commit();
      notify('Friend request accepted');
    } catch (error) {
      console.error('Accept friend failed:', error);
      notify('Could not accept request. Check Firestore Rules.');
    }
  }

  async function rejectFriendRequest(r) {
    if (!r?.id) return;

    try {
      await updateDoc(doc(db, 'friendRequests', r.id), {
        status: 'rejected',
        updatedAt: Date.now()
      });
      notify('Friend request declined');
    } catch (error) {
      console.error('Reject friend failed:', error);
      notify('Could not decline request');
    }
  }

  async function createChat() {
    const friend = friends.find(f => f.uid === newChatName);
    if (!friend || !user?.uid) return;
    const members = [user.uid, friend.uid].sort();
    const id = members.join('_');
    try {
      await setDoc(doc(db, 'chats', id), {
        members,
        memberNames: {
          [user.uid]: user.displayName || user.email || 'CUTE USER',
          [friend.uid]: friend.name
        },
        lastMessage: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      }, { merge: true });
      setActiveChat(id);
      setChatOpen(true);
      setNewChatName('');
      setShowNewChat(false);
      notify('Online chat opened');
    } catch (error) {
      console.error('Create online chat:', error);
      notify('Could not create chat: ' + error.message);
    }
  }
  async function commitOnlineChatMessage(payload, preview) {
    if (!user?.uid || !activeChat) throw new Error('Chat is not ready');

    const chatRef = doc(db, 'chats', activeChat);
    const messageRef = doc(collection(db, 'chats', activeChat, 'messages'));
    const batch = writeBatch(db);

    batch.set(messageRef, {
      senderUid: user.uid,
      senderName: user.displayName || user.email || 'CUTE USER',
      ...payload,
      createdAt: serverTimestamp()
    });

    batch.update(chatRef, {
      lastMessage: preview,
      updatedAt: serverTimestamp()
    });

    await batch.commit();
  }

  async function sendSticker(sticker) {
    if (activeConversation?.online) {
      try {
        await commitOnlineChatMessage(
          { sticker },
          'Sticker ' + sticker
        );
        setShowStickerPicker(false);
        setShowEmoji(false);
      } catch (error) {
        console.error('Send online sticker:', error);
        notify('Sticker failed: ' + error.message);
      }
      return;
    }

    const msg = { id: uid(), sticker, time: Date.now(), mine: true, seen: true };
    setMessages(p => ({ ...p, [activeChat]: [...(p[activeChat] || []), msg] }));
    setConversations(p => p.map(c =>
      c.id === activeChat ? { ...c, preview: 'Sticker ' + sticker } : c
    ));
    setShowStickerPicker(false);
    setShowEmoji(false);
  }

  async function sendMessage() {
    const text = messageText.trim();
    if (!text) return;

    if (activeConversation?.online) {
      try {
        await commitOnlineChatMessage({ text }, text);
        setMessageText('');
        setShowEmoji(false);
      } catch (error) {
        console.error('Send online message:', error);
        notify('Message failed: ' + error.message);
      }
      return;
    }

    const msg = { id: uid(), text, time: Date.now(), mine: true, seen: true };
    setMessages(p => ({ ...p, [activeChat]: [...(p[activeChat] || []), msg] }));
    setConversations(p => p.map(c =>
      c.id === activeChat ? { ...c, preview: text } : c
    ));
    setMessageText('');
    setShowEmoji(false);
  }

  async function messageAction(action, msg) {
    try {
      if (action === 'copy') {
        await navigator.clipboard.writeText(msg.text || msg.fileName || msg.gif || '');
        notify('Copied');
      } else if (action === 'share') {
        const value = msg.text || msg.fileName || 'CUTE LISTS attachment';
        if (navigator.share) await navigator.share({ title: 'CUTE LISTS', text: value });
        else { await navigator.clipboard.writeText(value); notify('Share text copied'); }
      } else if (action === 'delete') {
        if (!msg.mine) { notify('You can delete only your own messages'); return; }
        if (activeConversation?.online) {
          await deleteDoc(doc(db, 'chats', activeChat, 'messages', msg.id));
        } else {
          setMessages(p => ({ ...p, [activeChat]: (p[activeChat] || []).filter(x => x.id !== msg.id) }));
        }
        notify('Message deleted');
      }
    } catch (e) { if (e?.name !== 'AbortError') notify('Action is not available on this device'); }
    setChatActionId(null);
  }

  async function attachChatFile(e) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      notify('Choose a file smaller than 50 MB');
      input.value = '';
      return;
    }
    let objectUrl = '';
    try {
      const id = uid();
      const item = {
        id,
        name: file.name,
        type: file.type || 'application/octet-stream',
        size: file.size,
        createdAt: Date.now(),
        blob: file
      };
      // Create the preview URL before writing to IndexedDB so the UI can render
      // the attachment immediately after the local save succeeds.
      objectUrl = URL.createObjectURL(file);
      await mediaAction('put', item, CHAT_STORE);
      const msg = {
        id: uid(),
        text: '',
        attachmentId: id,
        fileName: file.name,
        fileType: item.type,
        time: Date.now(),
        mine: true,
        seen: true
      };
      setChatFileUrls(p => ({ ...p, [id]: objectUrl }));
      setMessages(p => ({
        ...p,
        [activeChat]: [...(p[activeChat] || []), msg]
      }));
      setConversations(p => p.map(c =>
        c.id === activeChat ? { ...c, preview: `📎 ${file.name}` } : c
      ));
      notify('Video/file added to this device chat');
    } catch (error) {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      console.error('Chat file save failed:', error);
      notify(`Could not save file: ${error?.name || error?.message || 'Device storage error'}`);
    } finally {
      input.value = '';
    }
  }

  async function loadGifPhotos(e) {
    const files = [...(e.target.files || [])]
      .filter(f => f.type.startsWith('image/')).slice(0, 8);
    if (!files.length) return;
    try {
      const images = await Promise.all(files.map(file => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      })));
      setGifPhotos(images);
      setGifPreview('');
      notify(`${images.length} photos added`);
    } catch {
      notify('Could not load photos');
    }
    e.target.value = '';
  }

  async function createGif() {
    if (!gifPhotos.length) {
      notify('Choose photos first');
      return;
    }
    setGifBusy(true);
    try {
      const width = 360, height = 360;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      const encoder = GIFEncoder();

      for (const src of gifPhotos) {
        const img = await new Promise((resolve, reject) => {
          const image = new Image();
          image.onload = () => resolve(image);
          image.onerror = reject;
          image.src = src;
        });

        const scale = Math.max(width / img.width, height / img.height);
        const w = img.width * scale, h = img.height * scale;
        ctx.fillStyle = '#100d18';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, (width-w)/2, (height-h)/2, w, h);

        if (gifSticker) {
          ctx.font = '42px Arial';
          ctx.textAlign = 'right';
          ctx.fillText(gifSticker, width - 18, 55);
        }

        if (gifText.trim()) {
          ctx.fillStyle = 'rgba(0,0,0,0.65)';
          ctx.fillRect(0, height - 65, width, 65);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 23px Arial';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(gifText.trim().slice(0, 35), width/2, height - 32);
        }

        const pixels = ctx.getImageData(0, 0, width, height).data;
        const palette = quantize(pixels, 256);
        const indexed = applyPalette(pixels, palette);
        encoder.writeFrame(indexed, width, height, {
          palette,
          delay: Math.round(1000 / gifSpeed),
          repeat: 0
        });
      }

      encoder.finish();
      const blob = new Blob([encoder.bytes()], { type: 'image/gif' });
      const reader = new FileReader();
      reader.onload = () => {
        setGifPreview(reader.result);
        setGifBusy(false);
        notify('GIF created successfully');
      };
      reader.onerror = () => {
        setGifBusy(false);
        notify('Could not preview GIF');
      };
      reader.readAsDataURL(blob);
    } catch (err) {
      console.error(err);
      setGifBusy(false);
      notify('GIF creation failed');
    }
  }

  async function saveGif() {
    if (!gifPreview) return;
    try {
      const response = await fetch(gifPreview);
      const blob = await response.blob();
      const item = {
        id: uid(),
        name: `cute-lists-${Date.now()}.gif`,
        createdAt: Date.now(),
        blob
      };
      await mediaAction('put', item, GIF_STORE);
      const url = URL.createObjectURL(blob);
      setSavedGifs(p => [{ ...item, url }, ...p]);
      const a = document.createElement('a');
      a.href = url;
      a.download = item.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      notify('GIF saved to My GIF Gallery');
    } catch (error) {
      console.error('GIF save failed:', error);
      notify('Could not save GIF');
    }
  }

  function sendGif() {
    if (!gifPreview) return;
    const msg = {
      id: uid(),
      text: '',
      gif: gifPreview,
      time: Date.now(),
      mine: true,
      seen: true
    };
    setMessages(p => ({
      ...p,
      [activeChat]: [...(p[activeChat] || []), msg]
    }));
    setConversations(p => p.map(c =>
      c.id === activeChat ? { ...c, preview: '🎞️ GIF' } : c
    ));
    setShowGifCreator(false);
    setGifPreview('');
    setGifPhotos([]);
    setGifText('');
    setGifSticker('❤️');
    notify('GIF added to chat');
  }

  function sendSavedGif(item) {
    if (!item || !activeChat) return;
    const msg = {
      id: uid(),
      text: '',
      gifId: item.id,
      time: Date.now(),
      mine: true,
      seen: true
    };
    setMessages(p => ({
      ...p,
      [activeChat]: [...(p[activeChat] || []), msg]
    }));
    setConversations(p => p.map(c =>
      c.id === activeChat ? { ...c, preview: '🎞️ GIF' } : c
    ));
    setShowGifGallery(false);
    notify('Saved GIF sent to chat');
  }

  async function deleteSavedGif(item) {
    if (!item) return;
    try {
      await mediaAction('delete', item.id, GIF_STORE);
      setSavedGifs(p => p.filter(g => g.id !== item.id));
      notify('GIF deleted from gallery');
    } catch (error) {
      console.error(error);
      notify('Could not delete GIF');
    }
  }

  function timeLabel(time) { return new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }

  if (!authReady) return <div className="auth-screen"><div className="auth-card">Loading CUTE LISTS...</div></div>;
  if (!user) return <AuthGate />;

  return <div className="app">
    <header className="top"><button className="brand" onClick={() => setPage('Home')}><span>◆</span> CUTE LISTS</button><div className="topright"><span className="secure"><Shield size={12}/> PRIVATE SPACE</span><button className="iconbtn" onClick={() => notify('You are all caught up')}><Bell size={19}/></button></div></header>
    <main>
      {page === 'Home' && <>
        <section className="hero"><div className="tag"><Sparkles size={12}/> ULTIMATE DIGITAL SPACE</div><h1>Your World.<br/><span>Your Vault.</span></h1><p>Connect, share and protect your digital world.</p><button className="primary" onClick={() => setShowPost(true)}><Plus size={18}/> Create Post</button></section>
        <button className="feed-composer" onClick={() => setShowPost(true)}><div className="feed-composer-avatar">{profilePhoto ? <img src={profilePhoto} alt=""/> : 'YOU'}</div><span>Share something with your friends...</span><b><Plus size={17}/> Post</b></button>
        <div className="sectionhead"><h2>Social Feed</h2><span className="live">● YOUR SPACE</span></div>
        <div className="tabs">{['Public', 'Friends Only'].map(t => <button key={t} className={tab===t?'active':''} onClick={()=>setTab(t)}>{t}</button>)}</div>
        {posts.filter(p => p.privacy===tab).map(p => <article className="post" key={p.id}><div className="posthead"><button className="avatar profile-link" onClick={()=>{setViewedProfile({uid:p.ownerUid,name:p.authorName||"CUTE USER",photo:p.authorPhoto||""});setPage("Member Profile");}} aria-label="Open member profile">{p.authorPhoto ? <img src={p.authorPhoto} alt=""/> : (p.authorName || "CU").slice(0,2).toUpperCase()}</button><div className="postauthor"><button className="post-author-link" onClick={()=>{setViewedProfile({uid:p.ownerUid,name:p.authorName||"CUTE USER",photo:p.authorPhoto||""});setPage("Member Profile");}}>{p.authorName || "CUTE USER"}</button><small>{(p.createdAt?.toDate ? p.createdAt.toDate() : new Date(p.createdAt || Date.now())).toLocaleString()} · {p.privacy}</small></div>{p.ownerUid === user?.uid && <button className="postdelete" onClick={()=>deletePost(p.id)} title="Delete post"><Trash2 size={17}/></button>}</div><p className="posttext">{p.text}</p>{p.mediaId && postMediaUrls[p.mediaId] && (p.mediaType?.startsWith('video/') ? <video className="post-media" src={postMediaUrls[p.mediaId]} controls playsInline/> : <img className="post-media" src={postMediaUrls[p.mediaId]} alt="Post media"/>)}{p.mediaId && !postMediaUrls[p.mediaId] && <small className="muted media-local-note">Media is stored on the device where it was posted.</small>}<div className="postactions"><button className={liked.includes(p.id)?'liked':''} onClick={()=>toggleLike(p.id)}><Heart size={18} fill={liked.includes(p.id)?'currentColor':'none'}/> {liked.includes(p.id)?'Liked':'Like'}</button><button onClick={()=>setCommentsFor(commentsFor===p.id?null:p.id)}><MessageSquare size={18}/> Comment ({(p.comments||[]).length})</button><span className="privacylabel">{p.privacy==='Public'?<Globe size={13}/>:<Lock size={13}/>} {p.privacy}</span></div>{commentsFor===p.id && <div className="commentarea">{(p.comments||[]).map(c=><div className="comment" key={c.id}><b>{c.authorName || 'CUTE USER'}</b><span>{c.text}</span></div>)}<div className="inlineform"><input value={commentText} onChange={e=>setCommentText(e.target.value)} placeholder="Write a comment..." onKeyDown={e=>e.key==='Enter'&&addComment(p.id)}/><button onClick={()=>addComment(p.id)}><Send size={16}/></button></div></div>}</article>)}
        {posts.filter(p=>p.privacy===tab).length===0 && <div className="empty"><ImageIcon size={30}/><b>Your {tab.toLowerCase()} feed is waiting</b><small>Create your first post.</small></div>}
      </>}
      {page === 'Explore' && <><h1>Find <span>Friends</span></h1><div className="panel codepanel"><div className="paneltitle"><UserPlus/><div><b>Your Friend Code</b><small>Share this code with people you know</small></div></div><div className="codebox"><strong>{friendCode}</strong><button onClick={copyCode}><Copy size={16}/> Copy</button></div><p className="hint">Your unique online friend code. Share it with friends to connect.</p></div><div className="panel"><h3>Join a Friend</h3><p>Enter their invite code to create a friend request.</p><div className="inlineform"><input value={code} onChange={e=>setCode(e.target.value)} placeholder="Enter friend code"/><button onClick={requestFriend}><Send size={16}/></button></div></div><div className="sectionhead"><h2>Friend Requests</h2><span className="count">{friendRequests.length}</span></div>{friendRequests.map(r=><div className="friendrow" key={r.id}><div className="avatar">{r.name.slice(0,2).toUpperCase()}</div><div className="grow"><b>{r.name}</b><small>{r.code} · {r.status}</small></div><button className="tinybtn" onClick={()=>acceptFriendRequest(r)}>Accept</button><button className="tinyicon" onClick={()=>rejectFriendRequest(r)}><X size={16}/></button></div>)}</>}
      {page === 'Vault' && <>
        <h1>Media <span>Vault</span></h1>
        <p className="muted">Your private photo and video library · Saved on this device</p>
        <label className="upload">
          <Upload size={26}/>
          <b>{videoBusy ? 'Saving media...' : 'Import Photos & Videos'}</b>
          <small>Choose photos or videos. Local copies remain inside this app.</small>
          <input type="file" accept="image/*,video/*" multiple onChange={addVideo} disabled={videoBusy}/>
        </label>
        <div className="sectionhead">
          <h2>Your Media</h2><span className="count">{videos.length}</span>
        </div>
        {videos.map(v => <div className="videoitem" key={v.id}>
          <div className="fileicon">
            {v.type?.startsWith('image/') ? <ImageIcon size={20}/> : <FileVideo size={20}/>}
          </div>
          <div className="grow">
            <b>{v.name}</b>
            <small>{v.type?.startsWith('image/') ? 'Photo' : 'Video'} · {(v.size/1024/1024).toFixed(1)} MB</small>
          </div>
          <button className="tinyicon" onClick={() => setActiveVideo(v)} title="Open">
            <Play size={18}/>
          </button>
          <button className="tinyicon danger" onClick={() => removeVideo(v)} title="Delete">
            <Trash2 size={18}/>
          </button>
        </div>)}
        {videos.length === 0 && <div className="empty">
          <ImageIcon size={30}/><b>Your vault is empty</b>
          <small>Import a photo or video to get started.</small>
        </div>}
        {activeVideo && <div className="overlay" onClick={() => setActiveVideo(null)}>
          <div className="modal videomodal" onClick={e => e.stopPropagation()}>
            <div className="modalhead">
              <b>{activeVideo.name}</b>
              <button className="tinyicon" onClick={() => setActiveVideo(null)}><X/></button>
            </div>
            {activeVideo.type?.startsWith('image/')
              ? <img src={activeVideo.url} alt={activeVideo.name} className="player"/>
              : <video ref={videoRef} src={activeVideo.url} controls autoPlay playsInline className="player"/>}
            <button className="secondary" onClick={() => {
              const a = document.createElement('a');
              a.href = activeVideo.url;
              a.download = activeVideo.name;
              a.click();
            }}><Download size={16}/> Export Media</button>
          </div>
        </div>}
      </>}
      {page === 'Chat' && <><div className="chatheading"><div><div className="eyebrow">PRIVATE MESSAGING</div><h1>Pixel <span>Chat</span></h1></div><button className="roundaction" onClick={()=>setShowNewChat(true)}><Plus/></button></div><div className={`chatlayout ${chatOpen ? 'chat-open' : ''}`}><aside className="chatlist"><div className="chatlisthead"><b>Messages</b><span>{conversations.length}</span></div><div className="chatsearch"><Search size={16}/><input placeholder="Search chats" onChange={e=>{const q=e.target.value.toLowerCase();document.querySelectorAll('.chatrow').forEach(el=>el.style.display=el.dataset.name.includes(q)?'flex':'none');}}/></div>{conversations.map(c=><button key={c.id} data-name={c.name.toLowerCase()} className={`chatrow ${activeChat===c.id?'chosen':''}`} onClick={()=>{setActiveChat(c.id);setChatOpen(true);}}><div className="chatavatar">{c.initials}</div><div className="chatrowtext"><b>{c.name}</b><small>{c.preview}</small></div><span className="chatstatus"/></button>)}</aside><section className="chatwindow"><div className="chatwinhead"><button className="chatback" onClick={()=>setChatOpen(false)} aria-label="Back to chats"><ChevronLeft size={19}/></button><div className="chatavatar">{activeConversation?.initials||'PV'}</div><div className="grow"><b>{activeConversation?.name}</b><small><span className="statusdot"/> {activeConversation?.online ? 'Online chat' : 'Local demo chat'}</small></div><button className="tinyicon" onClick={()=>startCall('audio')}><Phone size={17}/></button><button className="tinyicon" onClick={()=>startCall('video')}><VideoIcon size={18}/></button></div><div className="messages" key={activeChat}>{currentMessages.length===0&&<div className="chatempty"><div className="chatemptyicon"><Lock/></div><b>This is the beginning</b><small>Send a message to start this conversation.</small></div>}{currentMessages.map(m=><div className={`message ${m.mine?'mine':''}`} key={m.id}><div className="bubble">
          {m.sticker && <div className="chat-sticker">{m.sticker}</div>}
          {(m.gifId ? savedGifs.find(g => g.id === m.gifId)?.url : m.gif) ? <img src={m.gifId ? savedGifs.find(g => g.id === m.gifId)?.url : m.gif} className="chat-gif" alt="GIF message"/> : null}
          {(m.attachmentId ? chatFileUrls[m.attachmentId] : m.attachment) ? (m.fileType?.startsWith('image/') ? <a href={m.attachmentId ? chatFileUrls[m.attachmentId] : m.attachment} target="_blank" rel="noreferrer"><img src={m.attachmentId ? chatFileUrls[m.attachmentId] : m.attachment} className="chat-attachment-image" alt={m.fileName}/></a> : m.fileType?.startsWith('video/') ? <video className="chat-attachment-video" src={m.attachmentId ? chatFileUrls[m.attachmentId] : m.attachment} controls playsInline/> : <a className="chat-file-link" href={m.attachmentId ? chatFileUrls[m.attachmentId] : m.attachment} download={m.fileName}>📎 {m.fileName || 'Download file'}</a>) : null}
          {m.text && <div>{m.text}</div>}
          <div className="msgmeta">{timeLabel(m.time)} {m.mine&&<CheckCheck size={13}/>} <button className="msg-more" onClick={()=>setChatActionId(chatActionId===m.id?null:m.id)}>•••</button></div>
          {chatActionId===m.id && <div className="message-actions">{m.text && <button onClick={()=>messageAction('copy',m)}>Copy</button>}<button onClick={()=>messageAction('share',m)}>Share</button>{m.mine && <button onClick={()=>messageAction('delete',m)}>Delete</button>}{m.attachment && <a href={m.attachment} download={m.fileName || 'attachment'}>Save</a>}{m.gif && <a href={m.gif} download="cute-lists.gif">Save GIF</a>}</div>}
        </div></div>)}</div><div className="composer"><button className="tinyicon sticker-trigger" title="Stickers" onClick={()=>{setShowStickerPicker(v=>!v);setShowEmoji(false);}}>💟</button><button className="tinyicon" title="GIFs" onClick={()=>setShowGifGallery(true)}>GIF</button><button className="tinyicon" title="My GIF Gallery" onClick={()=>setShowGifGallery(true)}><ImageIcon size={19}/></button><button className="tinyicon" title="Create GIF" onClick={()=>setShowGifCreator(true)}><Sparkles size={19}/></button><button className="tinyicon" title="Attach photo, video or file" onClick={()=>chatFileRef.current?.click()}><Paperclip size={19}/></button><input ref={chatFileRef} type="file" accept="image/*,video/*,.pdf,.txt,.doc,.docx,.zip" hidden onChange={attachChatFile}/><div className="composeinput"><input value={messageText} onChange={e=>setMessageText(e.target.value)} placeholder="Type a message..." onKeyDown={e=>e.key==='Enter'&&sendMessage()}/><button className="tinyicon" onClick={()=>setShowEmoji(v=>!v)}><Smile size={19}/></button></div><button className="sendbtn" onClick={sendMessage}><Send size={18}/></button>{showStickerPicker&&<div className="stickerpicker"><div className="stickerhead"><b>💜 Stickers</b><button onClick={()=>setShowStickerPicker(false)}>✕</button></div><div className="stickergrid">{['❤️','😍','🥰','😘','💕','💖','💗','💓','💞','💘','💝','🫶','🌹','🧸','🐱','🐻','✨','🔥','🎀','💜','😭','😂','🥺','😘'].map((x,i)=><button key={i} onClick={()=>sendSticker(x)}>{x}</button>)}</div></div>}{showEmoji&&<div className="emojirow">{['😀','❤️','😂','🥰','🔥','👍','🎉','✨'].map(x=><button key={x} onClick={()=>setMessageText(p=>p+x)}>{x}</button>)}</div>}</div></section></div><div className="backendnote"><Shield size={14}/> Text messages and stickers sync through Firebase. Attachments and GIF sharing across devices require cloud storage.</div><div className="invitebar"><div><b><Hash size={15}/> Invite & connect</b><small>Share your code to start adding friends</small></div><button onClick={()=>setPage('Explore')}>Friend codes <ChevronLeft size={14}/></button></div></>}
      {page === 'Member Profile' && viewedProfile && <>
        <div className="pagehead">
          <button className="secondary" onClick={()=>setPage('Home')}>← Back</button>
          <span className="eyebrow">COMMUNITY PROFILE</span>
        </div>
        <div className="profile member-profile">
          <div className="bigavatar">
            {viewedProfile.photo ? <img src={viewedProfile.photo} alt=""/> : (viewedProfile.name||"CU").slice(0,2).toUpperCase()}
          </div>
          <h2>{viewedProfile.name}</h2>
          <p className="muted">{viewedProfile.uid===user?.uid ? 'Your profile' : 'CUTE LISTS member'}</p>
          <div className="stats">
            <div><b>{posts.filter(x=>x.ownerUid===viewedProfile.uid).length}</b><small>Posts</small></div>
          </div>
          {viewedProfile.uid!==user?.uid && <button className="secondary" onClick={requestMemberFriend}>＋ Add Friend</button>}
        </div>
        <h2 className="section-title">Posts</h2>
        {posts.filter(x=>x.ownerUid===viewedProfile.uid).map(p=><article className="post" key={p.id}>
          <p className="posttext">{p.text}</p>
          {p.mediaId && postMediaUrls[p.mediaId] && (p.mediaType?.startsWith('video/') ? <video className="post-media" src={postMediaUrls[p.mediaId]} controls playsInline/> : <img className="post-media" src={postMediaUrls[p.mediaId]} alt="Post media"/>)}
        </article>)}
        {posts.filter(x=>x.ownerUid===viewedProfile.uid).length===0 && <div className="panel muted">No posts yet.</div>}
      </>}

      {page === 'Profile' && <><h1>Your <span>Profile</span></h1><div className="profile">
        <div className="profile-cover" style={profileCover ? {backgroundImage:`url(${profileCover})`} : undefined}>
          <button className="cover-edit" onClick={() => coverRef.current?.click()}>EDIT COVER</button>
        </div>
        <input ref={coverRef} type="file" accept="image/*" hidden onChange={e=>{chooseProfileCover(e.target.files?.[0]);e.target.value='';}}/>
        <button className="bigavatar profile-photo-button" onClick={() => avatarRef.current?.click()}>{profilePhoto ? <img src={profilePhoto} alt="Profile"/> : "PV"}<span>EDIT PHOTO</span></button><input ref={avatarRef} type="file" accept="image/*" hidden onChange={e=>{chooseProfilePhoto(e.target.files?.[0]);e.target.value='';}}/><input ref={avatarCameraRef} type="file" accept="image/*" capture="user" hidden onChange={e=>{chooseProfilePhoto(e.target.files?.[0]);e.target.value='';}}/><div className="profile-photo-actions"><button className="secondary" onClick={()=>avatarRef.current?.click()}>Gallery</button><button className="secondary" onClick={()=>avatarCameraRef.current?.click()}>Take Photo</button></div><h2>{user.displayName || "CUTE USER"}</h2><p className="muted">{user.email}</p><div className="stats"><div><b>{posts.length}</b><small>Posts</small></div><div><b>{friends.length}</b><small>Friends</small></div><div><b>{videos.length}</b><small>Videos</small></div></div></div><button className="secondary" onClick={() => signOut(auth)}>Sign Out</button><section className="settings-section">
        <div className="settings-heading">PERSONALIZE YOUR EXPERIENCE</div>
        <button className="panel settingsrow" onClick={() => openSettings('Account')}><Settings size={20}/><span><b>Account Settings</b><small>Manage your profile and display name</small></span><ChevronLeft size={18}/></button>
        <button className="panel settingsrow" onClick={() => openSettings('Appearance')}><Sparkles size={20}/><span><b>Appearance</b><small>Choose your app theme</small></span><ChevronLeft size={18}/></button>
        <button className="panel settingsrow" onClick={() => openSettings('Privacy')}><Shield size={20}/><span><b>Privacy & Security</b><small>Control your post privacy</small></span><ChevronLeft size={18}/></button>
        <button className="panel settingsrow" onClick={() => openSettings('Storage')}><Lock size={20}/><span><b>Storage & Media</b><small>Review locally saved media</small></span><ChevronLeft size={18}/></button>
        <button className="panel settingsrow" onClick={() => openSettings('About')}><MessageCircle size={20}/><span><b>About CUTE LISTS</b><small>App information and feature notes</small></span><ChevronLeft size={18}/></button>
      </section></>}

    {incomingCall && <div className="overlay"><div className="modal">
      <div className="modalhead"><h2>Incoming {incomingCall.type === 'video' ? 'Video' : 'Voice'} Call</h2></div>
      <p><b>{incomingCall.callerName || 'CUTE USER'}</b> is calling you.</p>
      <div className="modalactions">
        <button className="primary" onClick={acceptCall}>Accept</button>
        <button className="secondary" onClick={rejectCall}>Decline</button>
      </div>
    </div></div>}
    {callUi && <div className="overlay call-overlay"><div className="modal call-modal">
      <div className="modalhead"><b>{callUi.type === 'video' ? 'Video Call' : 'Voice Call'} · {callUi.peerName}</b></div>
      <p>{callUi.status === 'ringing'
        ? 'Calling…'
        : `${Math.floor(callSeconds / 60).toString().padStart(2, '0')}:${(callSeconds % 60).toString().padStart(2, '0')}`}</p>
      {callUi.type === 'video' && <div className="call-videos">
        <video ref={remoteCallVideoRef} autoPlay playsInline className="remote-call-video"/>
        <video ref={localCallVideoRef} autoPlay muted playsInline className="local-call-video"/>
      </div>}
      {callUi.type === 'audio' && <audio ref={remoteCallVideoRef} autoPlay/>}
      <div className="call-controls">
        <button className="secondary" onClick={toggleCallMute}>{callMuted ? 'Unmute' : 'Mute'}</button>
        {callUi.type === 'video' && <button className="secondary" onClick={toggleCallCamera}>{cameraOff ? 'Camera On' : 'Camera Off'}</button>}
        <button className="primary danger" onClick={endCall}>End Call</button>
      </div>
    </div></div>}

    </main>
    <nav className="bottom"><button className="bottom-create" onClick={() => setShowPost(true)} aria-label="Create post"><Plus size={21}/><small>Post</small></button>{nav.map(([name, Icon])=><button key={name} className={page===name?'selected':''} onClick={()=>setPage(name)}><Icon size={21}/><small>{name}</small></button>)}</nav>
    {showPost&&<div className="overlay"><div className="modal post-modal"><div className="modalhead"><h2>Create Post</h2><button className="tinyicon" onClick={()=>{setShowPost(false);setPostMedia(null);if(postMediaUrl)URL.revokeObjectURL(postMediaUrl);setPostMediaUrl('');}}><X/></button></div><textarea placeholder="What's on your mind?" value={caption} onChange={e=>setCaption(e.target.value)}/><div className="post-media-actions"><button className="media-choice" onClick={()=>postMediaRef.current?.click()}><ImageIcon size={19}/><span><b>Gallery</b><small>Choose photo or video</small></span></button><button className="media-choice" onClick={()=>photoCaptureRef.current?.click()}><Camera size={19}/><span><b>Take Photo</b><small>Open camera for photo</small></span></button><button className="media-choice" onClick={()=>videoCaptureRef.current?.click()}><VideoIcon size={19}/><span><b>Record Video</b><small>Open camera for video</small></span></button></div><input ref={postMediaRef} type="file" accept="image/*,video/*" hidden onChange={e=>{choosePostMedia(e.target.files?.[0]);e.target.value='';}}/><input ref={photoCaptureRef} type="file" accept="image/*" capture="environment" hidden onChange={e=>{choosePostMedia(e.target.files?.[0]);e.target.value='';}}/><input ref={videoCaptureRef} type="file" accept="video/*" capture="environment" hidden onChange={e=>{choosePostMedia(e.target.files?.[0]);e.target.value='';}}/>{postMediaUrl && <div className="post-preview">{postMedia?.type.startsWith('video/')?<video src={postMediaUrl} controls playsInline/>:<img src={postMediaUrl} alt="Post preview"/>}<button className="tinyicon danger" onClick={()=>{URL.revokeObjectURL(postMediaUrl);setPostMediaUrl('');setPostMedia(null);}}>Remove</button></div>}<select value={privacy} onChange={e=>setPrivacy(e.target.value)}><option>Public</option><option>Friends Only</option></select><p className="media-local-note">Photos/videos are kept locally on this phone. Cross-device media sharing needs a cloud storage service.</p><button className="primary" onClick={addPost}>Publish Post</button></div></div>}
    {showNewChat&&<div className="overlay"><div className="modal"><div className="modalhead"><h2>New Online Conversation</h2><button className="tinyicon" onClick={()=>setShowNewChat(false)}><X/></button></div><p>Select a friend to start an online chat.</p>{friends.length===0?<p>Add a friend first to start chatting.</p>:<div className="friendselect">{friends.map(f=><button key={f.uid} className={`chatrow ${newChatName===f.uid?'chosen':''}`} onClick={()=>setNewChatName(f.uid)}><div className="chatavatar">{(f.name||'FR').slice(0,2).toUpperCase()}</div><div className="chatrowtext"><b>{f.name}</b><small>Friend · Online chat</small></div><span>{newChatName===f.uid?'✓':'›'}</span></button>)}</div>}<button className="primary" disabled={!friends.some(f=>f.uid===newChatName)} onClick={createChat}>Open Chat</button></div></div>}

    {settingsModal && <div className="overlay">
      <div className="modal">
        <div className="modalhead">
          <h2>{settingsModal === 'Account' ? '⚙️ Account Settings' : settingsModal === 'Appearance' ? '✨ Appearance' : settingsModal === 'Privacy' ? '🛡️ Privacy & Security' : settingsModal === 'About' ? '💜 About CUTE LISTS' : '💾 Storage & Media'}</h2>
          <button className="tinyicon" onClick={() => setSettingsModal('')}><X/></button>
        </div>
        {settingsModal === 'Account' && <>
          <label className="gif-label">Display Name</label>
          <input className="fullinput" value={displayNameDraft} maxLength={40} onChange={e=>setDisplayNameDraft(e.target.value)} placeholder="Your display name"/>
          <p className="muted">{user.email}</p>
          <button className="primary" onClick={saveAccountSettings}>Save Changes</button>
        </>}
        {settingsModal === 'Appearance' && <>
          <p className="muted">Choose the visual theme for CUTE LISTS on this device.</p>
          <div className="appearance-options">
            <button className={appearance === 'dark' ? 'appearance-choice active' : 'appearance-choice'} onClick={() => { setAppearance('dark'); save('cute_appearance', 'dark'); document.documentElement.dataset.cuteTheme = 'dark'; }}>
              <span className="theme-preview theme-dark">◐</span>
              <b>Dark Purple</b><small>Black · Neon Purple</small>
            </button>
            <button className={appearance === 'light' ? 'appearance-choice active' : 'appearance-choice'} onClick={() => { setAppearance('light'); save('cute_appearance', 'light'); document.documentElement.dataset.cuteTheme = 'light'; }}>
              <span className="theme-preview theme-light">☀</span>
              <b>Light</b><small>Bright · Soft Purple</small>
            </button>
          </div>
          <p className="muted">Theme preference is saved on this phone.</p>
        </>}
        {settingsModal === 'Privacy' && <>
          <p>Choose the default privacy for new posts.</p>
          <label className="gif-label">Default Post Privacy</label>
          <select className="fullinput" value={privacy} onChange={e=>setPrivacy(e.target.value)}>
            <option value="Public">Public</option>
            <option value="Friends Only">Friends Only</option>
          </select>
          <p className="muted">This setting applies to posts you create on this device. It does not change existing posts or provide server-side access control.</p>
          <button className="primary" onClick={()=>{setSettingsModal('');notify('Default post privacy updated');}}>Save Privacy</button>
        </>}
        {settingsModal === 'About' && <>
          <div className="about-brand"><span>💜</span><h3>CUTE LISTS</h3><small>YOUR PRIVATE SOCIAL SPACE</small></div>
          <div className="about-item"><b>Version</b><span>1.0 · Development build</span></div>
          <div className="about-item"><b>Source</b><span>Official project repository</span></div>
          <button className="secondary" onClick={async()=>{
            const link='https://github.com/ghtet6760-cell/CUTE-LIST-SOURCE';
            try { await navigator.clipboard.writeText(link); notify('Project link copied'); }
            catch { notify('Clipboard unavailable on this device'); }
          }}>Copy Project Link</button>
          <button className="secondary" onClick={async()=>{
            const link='https://github.com/ghtet6760-cell/CUTE-LIST-SOURCE';
            try {
              if (navigator.share) await navigator.share({title:'CUTE LISTS',text:'CUTE LISTS project',url:link});
              else { await navigator.clipboard.writeText(link); notify('Project link copied'); }
            } catch (error) { if (error?.name !== 'AbortError') notify('Share unavailable'); }
          }}>Share Project Link</button>
          <div className="about-item"><b>Account</b><span>{user?.email || 'Not signed in'}</span></div>
          <p className="muted">Chat attachments and Vault media are stored locally on this device. Cross-device media sync and reliable calls may require additional backend services. Some features still need real-device testing.</p>
        </>}
        {settingsModal === 'Storage' && <>
          <p className="muted">Media saved locally on this device.</p>
          {storageInfo ? <>
            <div className="panel"><b>Videos</b><span>{storageInfo.videos}</span></div>
            <div className="panel"><b>Saved GIFs</b><span>{storageInfo.gifs}</span></div>
            <div className="panel"><b>Chat Files</b><span>{storageInfo.chatFiles}</span></div>
            <div className="panel"><b>Post Media (local)</b><span>{storageInfo.postMedia || 0}</span></div>
            <div className="panel"><b>Total media size</b><span>{(storageInfo.bytes/1024/1024).toFixed(2)} MB</span></div>
          </> : <p>Loading storage information...</p>}
          <button className="secondary" onClick={loadStorageInfo}>Refresh Storage Info</button>
          <p className="muted">Your media is stored on this phone. No files are deleted from this screen.</p>
        </>}
      </div>
    </div>}
    {showGifGallery && <div className="overlay">
      <div className="modal gifmodal">
        <div className="modalhead">
          <h2>💜 My GIF Gallery</h2>
          <button className="tinyicon" onClick={()=>setShowGifGallery(false)}><X/></button>
        </div>
        {savedGifs.length === 0
          ? <p className="muted">No saved GIFs yet. Create a GIF and tap Save GIF.</p>
          : <div className="gif-thumbs">
              {savedGifs.map(item => <div key={item.id} className="gif-gallery-item">
                <img src={item.url} alt={item.name}/>
                <small>{item.name}</small>
                <button className="primary" onClick={()=>sendSavedGif(item)}><Send size={15}/> Send</button>
                <button className="secondary" onClick={()=>deleteSavedGif(item)}><Trash2 size={15}/> Delete</button>
              </div>)}
            </div>}
      </div>
    </div>}

    {showGifCreator && <div className="overlay">
      <div className="modal gifmodal">
        <div className="modalhead">
          <h2>✨ GIF Creator</h2>
          <button className="tinyicon" onClick={()=>setShowGifCreator(false)}><X/></button>
        </div>
        <p>Create your own animated GIF from photos.</p>
        <label className="gif-upload">
          <ImageIcon size={23}/>
          <b>Choose Photos</b>
          <small>Up to 8 photos · JPG, PNG, WEBP</small>
          <input type="file" accept="image/*" multiple onChange={loadGifPhotos}/>
        </label>
        <div className="gif-count">{gifPhotos.length} / 8 photos selected</div>
        {gifPhotos.length > 0 && <div className="gif-thumbs">
          {gifPhotos.map((src,i)=><img key={i} src={src} alt={`Frame ${i+1}`}/>)}
        </div>}
        <label className="gif-label">Text on GIF</label>
        <input className="fullinput" value={gifText} maxLength={35}
          onChange={e=>setGifText(e.target.value)} placeholder="Write something..."/>
        <label className="gif-label">Sticker</label>
        <div className="gif-stickers">
          {['❤️','😂','🥰','🔥','✨','👍','🎉','💜','😘','😍'].map(x=>
            <button key={x} className={gifSticker===x?'chosen':''}
              onClick={()=>setGifSticker(x)}>{x}</button>)}
          <button className={gifSticker===''?'chosen':''}
            onClick={()=>setGifSticker('')}>None</button>
        </div>
        <label className="gif-label">Animation Speed: {gifSpeed} FPS</label>
        <input className="gif-range" type="range" min="1" max="12"
          value={gifSpeed} onChange={e=>setGifSpeed(Number(e.target.value))}/>
        <button className="primary" disabled={gifBusy || !gifPhotos.length}
          onClick={createGif}>{gifBusy?'Creating GIF...':'Create GIF'}</button>
        {gifPreview && <div className="gif-result">
          <b>Preview</b>
          <img src={gifPreview} alt="Your animated GIF" onClick={()=>window.open(gifPreview, '_blank', 'noopener,noreferrer')} title="Tap to open GIF"/>
          <button className="secondary" onClick={saveGif}><Download size={16}/> Save GIF</button>
          <button className="primary" onClick={sendGif}><Send size={16}/> Send to Chat</button>
        </div>}
        <small className="gif-note">GIF creation works on this device. Sending to another phone requires online chat and storage integration.</small>
      </div>
    </div>}

    {toast&&<div className="toast">{toast}</div>}
  </div>;
}
