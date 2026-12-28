from pathlib import Path
p=Path('/mnt/data/cute-work/src/App.jsx')
s=p.read_text()
s=s.replace("const GIF_STORE = 'gifs';", "const GIF_STORE = 'gifs';\nconst POST_STORE = 'postMedia';")
s=s.replace("const req = indexedDB.open(DB_NAME, 2);", "const req = indexedDB.open(DB_NAME, 3);")
s=s.replace("[STORE, CHAT_STORE, GIF_STORE]", "[STORE, CHAT_STORE, GIF_STORE, POST_STORE]")
s=s.replace("  const [privacy, setPrivacy] = useState('Public');", "  const [privacy, setPrivacy] = useState('Public');\n  const [postMedia, setPostMedia] = useState(null);\n  const [postMediaUrl, setPostMediaUrl] = useState('');\n  const [postMediaUrls, setPostMediaUrls] = useState({});\n  const [profilePhoto, setProfilePhoto] = useState(() => read('cute_profile_photo', ''));\n  const postMediaRef = useRef(null);\n  const avatarRef = useRef(null);")
# add media loading effect after toast effect
needle="  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2600); return () => clearTimeout(t); }, [toast]);"
insert=needle+"\n  useEffect(() => {\n    let active = true; const urls = {};\n    (async () => { try { const items = await mediaAction('getAll', null, POST_STORE); if (!active) return; for (const item of items) if (item.blob) urls[item.id] = URL.createObjectURL(item.blob); setPostMediaUrls(urls); } catch (e) { console.error('Post media load failed', e); } })();\n    return () => { active = false; Object.values(urls).forEach(URL.revokeObjectURL); };\n  }, []);"
s=s.replace(needle,insert)
# add handlers before saveAccountSettings
needle="  async function saveAccountSettings() {"
handlers="""  function choosePostMedia(file) {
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
      try { await setDoc(doc(db, 'publicProfiles', user.uid), { photoURL: data }, { merge: true }); } catch (e) { console.warn('Profile photo cloud sync unavailable', e); notify('Photo saved locally; online sync is blocked by Firebase rules'); }
    } catch (e) { console.error(e); notify('Could not load this photo'); }
  }

"""
s=s.replace(needle,handlers+needle)
# include photoURL in save settings documents
s=s.replace("        displayName: name,\n        friendCode,", "        displayName: name,\n        photoURL: profilePhoto || '',\n        friendCode,")
# this replacement occurs both users and publicProfiles
# replace addPost body
start=s.index('  async function addPost() {')
end=s.index('\n  async function deletePost', start)
new="""  async function addPost() {
    if ((!caption.trim() && !postMedia) || !user?.uid) return notify('Write something or add a photo/video');
    try {
      let mediaId = '';
      if (postMedia) { mediaId = uid(); await mediaAction('put', { id: mediaId, name: postMedia.name, type: postMedia.type, size: postMedia.size, createdAt: Date.now(), blob: postMedia }, POST_STORE); }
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
"""
s=s[:start]+new+s[end:]
# feed avatar and media
old='<div className="avatar">{(p.authorName || "CU").slice(0,2).toUpperCase()}</div>'
new='<div className="avatar">{p.authorPhoto ? <img src={p.authorPhoto} alt=""/> : (p.authorName || "CU").slice(0,2).toUpperCase()}</div>'
s=s.replace(old,new)
s=s.replace('<p className="posttext">{p.text}</p><div className="postactions">', '<p className="posttext">{p.text}</p>{p.mediaId && postMediaUrls[p.mediaId] && (p.mediaType?.startsWith(\'video/\') ? <video className="post-media" src={postMediaUrls[p.mediaId]} controls playsInline/> : <img className="post-media" src={postMediaUrls[p.mediaId]} alt="Post media"/>)}{p.mediaId && !postMediaUrls[p.mediaId] && <small className="muted media-local-note">Media is stored on the device where it was posted.</small>}<div className="postactions">')
# profile area
s=s.replace('<div className="bigavatar">PV</div><h2>{user.displayName || "CUTE USER"}</h2>', '<button className="bigavatar profile-photo-button" onClick={() => avatarRef.current?.click()}>{profilePhoto ? <img src={profilePhoto} alt="Profile"/> : "PV"}<span>EDIT PHOTO</span></button><input ref={avatarRef} type="file" accept="image/*" hidden onChange={e=>chooseProfilePhoto(e.target.files?.[0])}/><h2>{user.displayName || "CUTE USER"}</h2>')
# create post modal
old='''{showPost&&<div className="overlay"><div className="modal"><div className="modalhead"><h2>Create Post</h2><button className="tinyicon" onClick={()=>setShowPost(false)}><X/></button></div><textarea placeholder="What's on your mind?" value={caption} onChange={e=>setCaption(e.target.value)}/><select value={privacy} onChange={e=>setPrivacy(e.target.value)}><option>Public</option><option>Friends Only</option></select><button className="primary" onClick={addPost}>Publish Post</button></div></div>}'''
new='''{showPost&&<div className="overlay"><div className="modal post-modal"><div className="modalhead"><h2>Create Post</h2><button className="tinyicon" onClick={()=>{setShowPost(false);setPostMedia(null);if(postMediaUrl)URL.revokeObjectURL(postMediaUrl);setPostMediaUrl('');}}><X/></button></div><textarea placeholder="What's on your mind?" value={caption} onChange={e=>setCaption(e.target.value)}/><div className="post-media-actions"><button className="secondary" onClick={()=>{if(postMediaRef.current){postMediaRef.current.removeAttribute('capture');postMediaRef.current.click();}}}><ImageIcon size={17}/> Gallery</button><button className="secondary" onClick={()=>{if(postMediaRef.current){postMediaRef.current.setAttribute('capture','environment');postMediaRef.current.click();}}}><VideoIcon size={17}/> Camera</button></div><input ref={postMediaRef} type="file" accept="image/*,video/*" hidden onChange={e=>choosePostMedia(e.target.files?.[0])}/>{postMediaUrl && <div className="post-preview">{postMedia?.type.startsWith('video/')?<video src={postMediaUrl} controls playsInline/>:<img src={postMediaUrl} alt="Post preview"/>}<button className="tinyicon danger" onClick={()=>{URL.revokeObjectURL(postMediaUrl);setPostMediaUrl('');setPostMedia(null);}}>Remove</button></div>}<select value={privacy} onChange={e=>setPrivacy(e.target.value)}><option>Public</option><option>Friends Only</option></select><p className="media-local-note">Photos/videos are kept locally on this phone. Cross-device media sharing needs a cloud storage service.</p><button className="primary" onClick={addPost}>Publish Post</button></div></div>}'''
if old not in s: print('modal old not found')
s=s.replace(old,new)
p.write_text(s)
