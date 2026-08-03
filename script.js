// Netlify-ready client script (no secret keys embedded).
// Configure your Supabase anon key and Cloudinary name in localStorage,
// or edit the two variables below.

const SUPABASE_URL = localStorage.getItem('nv_sb_url') || 'https://YOUR_SUPABASE_PROJECT.supabase.co';
const SUPABASE_ANON_KEY = localStorage.getItem('nv_sb_key') || 'YOUR_ANON_KEY';
const CLOUDINARY_CLOUD_NAME = localStorage.getItem('nv_cloud_name') || 'YOUR_CLOUD_NAME';
const CLOUDINARY_PRESET = 'naughtyvibes'; // create an unsigned preset named 'naughtyvibes' (or change this)

if (!window.supabase || !window.supabase.createClient) {
  console.error('Supabase JS not loaded. Include the UMD before this script.');
}
const supabase = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

let currentUser = null;
let currentProfile = null;
let tracks = [];
let appSettings = {
  reg_fee: 10000,
  upload_fee: 5000,
  download_earn: 20,
  opay_account: '9123284725',
  opay_name: 'SOLOMON CYRUS',
  sterling_account: '0026818198',
  sterling_name: 'SOLOMON CYRUS',
  whatsapp_number: '2349123284725',
  cloud_name: CLOUDINARY_CLOUD_NAME
};
let pendingType = null;
let pendingEmail = null;

function showToast(msg, type = 'success') {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.style.display = 'block';
  t.style.background = type === 'error' ? '#FF6B9D' : 'var(--neon-gradient)';
  setTimeout(() => t.style.display = 'none', 3500);
}
function toggleMobileNav() { document.getElementById('nav-links').classList.toggle('show'); }
function copyToClipboard(t) { navigator.clipboard.writeText(t); showToast('Copied ' + t); }
function showPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const el = document.getElementById(id);
  if (el) el.classList.add('active');
  if (id === 'home' || id === 'songs') loadTracks();
  if (id === 'dashboard') loadArtistDashboard();
  if (id === 'admin') loadAdminDashboard();
  window.scrollTo(0, 0);
}
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])); }

async function loadSettings() {
  if (!supabase) return;
  try {
    const { data, error } = await supabase.from('settings').select('*').eq('id', 1).maybeSingle();
    if (error) throw error;
    if (data) { appSettings = Object.assign({}, appSettings, data); }
    else {
      await supabase.from('settings').insert([{
        id: 1,
        reg_fee: appSettings.reg_fee,
        upload_fee: appSettings.upload_fee,
        download_earn: appSettings.download_earn,
        opay_account: appSettings.opay_account,
        opay_name: appSettings.opay_name,
        sterling_account: appSettings.sterling_account,
        sterling_name: appSettings.sterling_name,
        whatsapp_number: appSettings.whatsapp_number,
        cloud_name: appSettings.cloud_name
      }]);
    }
  } catch (e) {
    console.warn('loadSettings fallback', e);
  } finally {
    try {
      document.getElementById('opay-acc-txt').textContent = appSettings.opay_account;
      document.getElementById('opay-name-txt').textContent = appSettings.opay_name;
      document.getElementById('sterling-acc-txt').textContent = appSettings.sterling_account;
      document.getElementById('sterling-name-txt').textContent = appSettings.sterling_name;
      document.getElementById('bank-info-display').innerHTML = `OPay: ${appSettings.opay_account}<br>Sterling: ${appSettings.sterling_account}`;
      if (document.getElementById('set-reg-fee')) document.getElementById('set-reg-fee').value = appSettings.reg_fee;
      if (document.getElementById('set-upload-fee')) document.getElementById('set-upload-fee').value = appSettings.upload_fee;
      if (document.getElementById('set-download-earn')) document.getElementById('set-download-earn').value = appSettings.download_earn;
      if (document.getElementById('set-opay-acc')) document.getElementById('set-opay-acc').value = appSettings.opay_account;
      if (document.getElementById('set-opay-name')) document.getElementById('set-opay-name').value = appSettings.opay_name;
      if (document.getElementById('set-sterling-acc')) document.getElementById('set-sterling-acc').value = appSettings.sterling_account;
      if (document.getElementById('set-sterling-name')) document.getElementById('set-sterling-name').value = appSettings.sterling_name;
      if (document.getElementById('set-whatsapp')) document.getElementById('set-whatsapp').value = appSettings.whatsapp_number;
      if (document.getElementById('set-cloud-name')) document.getElementById('set-cloud-name').value = appSettings.cloud_name;
    } catch (err) {}
  }
}

async function checkSession() {
  if (!supabase) return;
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
      currentUser = session.user;
      const { data: profile } = await supabase.from('profiles').select('*').eq('id', currentUser.id).maybeSingle();
      currentProfile = profile;
      if (profile) {
        document.getElementById('btn-login').style.display = 'none';
        const badge = document.getElementById('user-badge'); if (badge) { badge.style.display = 'flex'; badge.classList.add('active'); }
        if (document.getElementById('user-name')) document.getElementById('user-name').textContent = profile.name || currentUser.email;
      }
    }
  } catch (err) {
    console.warn('checkSession error', err);
  }
}

function openRegistration() { document.getElementById('registrationModal').classList.add('active'); }
function closeRegistration() { document.getElementById('registrationModal').classList.remove('active'); }
function openLoginModal() { document.getElementById('loginModal').classList.add('active'); }
function closeLoginModal() { document.getElementById('loginModal').classList.remove('active'); if (document.getElementById('login-error')) document.getElementById('login-error').style.display = 'none'; }

async function submitRegistration(e) {
  e.preventDefault();
  if (!supabase) return showToast('Supabase client not configured', 'error');
  const name = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim().toLowerCase();
  const password = document.getElementById('reg-password').value;
  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { name, role: 'artist' } } });
  if (error) { showToast(error.message, 'error'); return; }
  pendingEmail = email;
  pendingType = 'registration';
  closeRegistration();
  document.getElementById('paymentModal').classList.add('active');
  showToast('Account created! Now pay ₦' + appSettings.reg_fee + ' to OPay/Sterling');
}

async function handleLogin(e) {
  e.preventDefault();
  if (!supabase) return showToast('Supabase client not configured', 'error');
  const email = document.getElementById('login-email').value.trim().toLowerCase();
  const password = document.getElementById('login-password').value;
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) { if (document.getElementById('login-error')) { document.getElementById('login-error').style.display = 'block'; document.getElementById('login-error').textContent = error.message; } return; }
  currentUser = data.user;
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', currentUser.id).maybeSingle();
  currentProfile = profile;
  if (profile && profile.role === 'artist' && !profile.has_paid_reg) {
    showToast('Pay registration fee first', 'error');
    await supabase.auth.signOut();
    return;
  }
  closeLoginModal();
  if (document.getElementById('btn-login')) document.getElementById('btn-login').style.display = 'none';
  if (document.getElementById('user-badge')) document.getElementById('user-badge').style.display = 'flex';
  if (document.getElementById('user-name')) document.getElementById('user-name').textContent = profile?.name || currentUser.email;
  showPage(profile?.role === 'admin' ? 'admin' : 'dashboard');
  showToast('Welcome ' + (profile?.name || currentUser.email));
}

async function logoutUser() {
  if (supabase) await supabase.auth.signOut();
  currentUser = null; currentProfile = null;
  if (document.getElementById('btn-login')) document.getElementById('btn-login').style.display = 'block';
  if (document.getElementById('user-badge')) document.getElementById('user-badge').style.display = 'none';
  showPage('home');
  showToast('Logged out');
}

function openPaymentModal(type) { pendingType = type; document.getElementById('paymentModal').classList.add('active'); document.getElementById('payment-title').textContent = type === 'registration' ? `Pay Registration ₦${appSettings.reg_fee}` : `Pay Upload Credit ₦${appSettings.upload_fee}`; }
function closePaymentModal() { document.getElementById('paymentModal').classList.remove('active'); }

async function confirmPayment() {
  const proof = document.getElementById('payment-proof').value.trim();
  const bank = document.querySelector('input[name="bank-choice"]:checked')?.value || 'OPay';
  if (!proof) return showToast('Enter sender name/ref', 'error');
  const email = pendingEmail || currentProfile?.email || currentUser?.email;
  if (!email) return showToast('Email not found', 'error');
  const { data: profileData } = await supabase.from('profiles').select('*').eq('email', email).maybeSingle();
  const name = profileData?.name || email;
  const amount = pendingType === 'registration' ? appSettings.reg_fee : appSettings.upload_fee;
  const { error } = await supabase.from('payment_proofs').insert({ email, name, type: pendingType, proof, bank, amount, status: 'pending' });
  if (error) { showToast(error.message, 'error'); return; }
  if (pendingType === 'registration') {
    await supabase.from('profiles').update({ has_paid_reg: true, upload_credits: 3 }).eq('email', email);
  } else {
    if (currentProfile) await supabase.from('profiles').update({ upload_credits: (currentProfile.upload_credits || 0) + 1 }).eq('id', currentProfile.id);
  }
  showToast('✅ Proof saved! Admin will verify. You can login now.');
  closePaymentModal();
  if (pendingType === 'registration') openLoginModal();
}

function sendWhatsAppProof() {
  const proof = document.getElementById('payment-proof').value.trim() || 'No ref';
  const bank = document.querySelector('input[name="bank-choice"]:checked')?.value || 'OPay';
  const email = pendingEmail || currentProfile?.email || '';
  const msg = `Hello NaughtyVibes Admin,%0A%0AI just paid for ${pendingType || 'registration'}%0AEmail: ${email}%0AAmount: ₦${pendingType === 'registration' ? appSettings.reg_fee : appSettings.upload_fee}%0ABank: ${bank}%0ARef/Sender: ${proof}%0A%0APlease verify.`;
  window.open(`https://wa.me/${appSettings.whatsapp_number}?text=${msg}`, '_blank');
}

async function uploadToCloudinary(file, type) {
  const cloudName = appSettings.cloud_name || CLOUDINARY_CLOUD_NAME;
  if (!cloudName || cloudName === 'YOUR_CLOUD_NAME') {
    throw new Error('Set Cloudinary Cloud Name in Admin Settings or localStorage first');
  }
  const form = new FormData();
  form.append('file', file);
  form.append('upload_preset', CLOUDINARY_PRESET);
  const resource = type === 'image' ? 'image' : 'video';
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/${resource}/upload`, { method: 'POST', body: form });
  const data = await res.json();
  if (!data.secure_url) throw new Error(data.error?.message || 'Cloudinary upload failed');
  return data.secure_url;
}

async function loadTracks() {
  if (!supabase) return;
  try {
    const { data, error } = await supabase.from('tracks').select('*').eq('approved', true).order('downloads', { ascending: false });
    if (error) { console.log(error); tracks = []; return; }
    tracks = data || [];
    renderHome();
  } catch (e) {
    console.error('loadTracks error', e);
  }
}

function cardSmall(t) {
  const mp3Enc = encodeURIComponent(t.mp3_url || '');
  const titleAttr = escapeHtml(t.title || '');
  const artistAttr = escapeHtml(t.artist || '');
  const cover = t.cover_url || 'https://via.placeholder.com/60';
  return `<div class="track-item-small" data-id="${t.id}">
    <div class="circle-avatar"><img src="${cover}" onerror="this.src='https://via.placeholder.com/60'"></div>
    <div class="track-details"><span class="track-title">${escapeHtml(t.title)}</span><span class="track-meta">${escapeHtml(t.artist)} • ${t.downloads || 0}</span></div>
    <div class="track-actions-mini">
      <button class="icon-btn-mini play-btn" data-url="${mp3Enc}" data-title="${titleAttr}" data-artist="${artistAttr}" data-cover="${encodeURIComponent(cover)}"><i class="fas fa-play"></i></button>
      <button class="icon-btn-mini download-btn" data-id="${t.id}"><i class="fas fa-download"></i></button>
    </div>
  </div>`;
}

function cardGrid(t) {
  const mp3Enc = encodeURIComponent(t.mp3_url || '');
  const cover = t.cover_url || 'https://via.placeholder.com/300';
  return `<div class="song-card" data-id="${t.id}">
    <img src="${cover}" onerror="this.src='https://via.placeholder.com/300'">
    <strong>${escapeHtml(t.title)}</strong>
    <span style="display:block;color:#888;font-size:0.85rem;">${escapeHtml(t.artist)} • ${escapeHtml(t.genre || '')}</span>
    <div style="margin-top:0.8rem;display:flex;gap:0.5rem;">
      <button class="auth-btn filled play-btn" style="flex:1;" data-url="${mp3Enc}" data-title="${escapeHtml(t.title)}" data-artist="${escapeHtml(t.artist)}" data-cover="${encodeURIComponent(cover)}"><i class="fas fa-play"></i> Play</button>
      <button class="auth-btn outline download-btn" style="flex:1;" data-id="${t.id}">DL</button>
    </div>
  </div>`;
}

function renderHome() {
  const trending = tracks.filter(t => t.type === 'trending');
  const coming = tracks.filter(t => t.type === 'coming-soon');
  const mixtapes = tracks.filter(t => t.type === 'mixtape');
  if (document.getElementById('trending-list')) document.getElementById('trending-list').innerHTML = trending.map(cardSmall).join('') || '<p style="padding:1rem;color:#666">No tracks</p>';
  if (document.getElementById('coming-soon-list')) document.getElementById('coming-soon-list').innerHTML = coming.map(cardSmall).join('') || '<p style="padding:1rem;color:#666">None</p>';
  if (document.getElementById('hit-songs-list')) document.getElementById('hit-songs-list').innerHTML = tracks.slice(0, 5).map(cardSmall).join('');
  if (document.getElementById('mixtape-list')) document.getElementById('mixtape-list').innerHTML = mixtapes.map(cardSmall).join('');
  if (document.getElementById('all-songs-grid')) document.getElementById('all-songs-grid').innerHTML = tracks.map(cardGrid).join('');
  const mixGrid = document.getElementById('all-mixtapes-grid'); if (mixGrid) mixGrid.innerHTML = mixtapes.map(cardGrid).join('');
  if (document.getElementById('count-coming')) document.getElementById('count-coming').textContent = coming.length;
  if (document.getElementById('count-hits')) document.getElementById('count-hits').textContent = tracks.length;

  document.querySelectorAll('.play-btn').forEach(btn => {
    btn.removeEventListener('click', btn._playHandler);
    btn._playHandler = async (e) => {
      const url = decodeURIComponent(btn.dataset.url || '');
      const title = btn.dataset.title || '';
      const artist = btn.dataset.artist || '';
      const cover = decodeURIComponent(btn.dataset.cover || '') || 'https://via.placeholder.com/60';
      playPreview(url, title, artist, cover);
    };
    btn.addEventListener('click', btn._playHandler);
  });

  document.querySelectorAll('.download-btn').forEach(btn => {
    btn.removeEventListener('click', btn._dlHandler);
    btn._dlHandler = async (e) => {
      const id = btn.dataset.id;
      if (!id) return;
      await downloadTrack(id);
    };
    btn.addEventListener('click', btn._dlHandler);
  });
}

function playPreview(url, title, artist, cover) {
  if (!url) { showToast('No preview', 'error'); return; }
  try {
    const coverEl = document.getElementById('player-cover'); if (coverEl) coverEl.src = cover;
    const titleEl = document.getElementById('player-title'); if (titleEl) titleEl.textContent = title;
    const artistEl = document.getElementById('player-artist'); if (artistEl) artistEl.textContent = artist;
    const a = document.getElementById('audio-element');
    a.src = url;
    a.play();
    const deck = document.getElementById('global-player'); if (deck) deck.classList.add('show');
  } catch (err) {
    console.error('playPreview error', err);
    showToast('Playback failed', 'error');
  }
}
function closePlayer() { const deck = document.getElementById('global-player'); if (deck) deck.classList.remove('show'); const a = document.getElementById('audio-element'); if (a) a.pause(); }

async function downloadTrack(id) {
  const modal = document.getElementById('adWallModal');
  const timer = document.getElementById('ad-timer');
  const bar = document.getElementById('ad-progress-bar');
  if (!modal || !timer || !bar) return;
  modal.classList.add('active');
  let s = 15; timer.textContent = s; bar.style.width = '0%';
  const int = setInterval(async () => {
    s--; timer.textContent = s; bar.style.width = ((15 - s) / 15 * 100) + '%';
    if (s <= 0) {
      clearInterval(int);
      modal.classList.remove('active');
      const track = tracks.find(t => String(t.id) === String(id));
      if (!track) return;
      await supabase.from('tracks').update({ downloads: (track.downloads || 0) + 1 }).eq('id', id);
      const earn = Math.round((appSettings.download_earn || 20) * 0.5);
      try {
        if (track.artist_email) {
          const { data: artistProfile } = await supabase.from('profiles').select('*').eq('email', track.artist_email).maybeSingle();
          if (artistProfile) await supabase.from('profiles').update({ balance: (artistProfile.balance || 0) + earn }).eq('id', artistProfile.id);
        }
        const { data: adminProfile } = await supabase.from('profiles').select('*').eq('role', 'admin').limit(1).maybeSingle();
        if (adminProfile) await supabase.from('profiles').update({ balance: (adminProfile.balance || 0) + earn }).eq('id', adminProfile.id);
      } catch (e) { console.warn('earning update failed', e); }
      const a = document.createElement('a'); a.href = track.mp3_url; a.download = true; a.target = '_blank'; document.body.appendChild(a); a.click(); a.remove();
      showToast(`Downloading ${track.title} - Artist earned ₦${earn}`);
      loadTracks();
    }
  }, 1000);
}

function handleSearch(q) {
  const term = (q || '').toLowerCase();
  const filtered = tracks.filter(t => (t.title || '').toLowerCase().includes(term) || (t.artist || '').toLowerCase().includes(term));
  if (document.getElementById('all-songs-grid')) document.getElementById('all-songs-grid').innerHTML = filtered.map(cardGrid).join('');
  document.querySelectorAll('.play-btn').forEach(btn => {
    btn.removeEventListener('click', btn._playHandler);
    btn._playHandler = (e) => {
      const url = decodeURIComponent(btn.dataset.url || '');
      const title = btn.dataset.title || '';
      const artist = btn.dataset.artist || '';
      const cover = decodeURIComponent(btn.dataset.cover || '') || 'https://via.placeholder.com/60';
      playPreview(url, title, artist, cover);
    };
    btn.addEventListener('click', btn._playHandler);
  });
  document.querySelectorAll('.download-btn').forEach(btn => {
    btn.removeEventListener('click', btn._dlHandler);
    btn._dlHandler = async () => { await downloadTrack(btn.dataset.id); };
    btn.addEventListener('click', btn._dlHandler);
  });
  if (term.length > 1) showPage('songs');
}

function filterByGenre(g) {
  if (g === 'all') { if (document.getElementById('all-songs-grid')) document.getElementById('all-songs-grid').innerHTML = tracks.map(cardGrid).join(''); }
  else { if (document.getElementById('all-songs-grid')) document.getElementById('all-songs-grid').innerHTML = tracks.filter(t => t.genre === g).map(cardGrid).join(''); }
  document.querySelectorAll('.play-btn').forEach(btn => {
    btn.removeEventListener('click', btn._playHandler);
    btn._playHandler = (e) => {
      const url = decodeURIComponent(btn.dataset.url || '');
      const title = btn.dataset.title || '';
      const artist = btn.dataset.artist || '';
      const cover = decodeURIComponent(btn.dataset.cover || '') || 'https://via.placeholder.com/60';
      playPreview(url, title, artist, cover);
    };
    btn.addEventListener('click', btn._playHandler);
  });
  document.querySelectorAll('.download-btn').forEach(btn => {
    btn.removeEventListener('click', btn._dlHandler);
    btn._dlHandler = async () => { await downloadTrack(btn.dataset.id); };
    btn.addEventListener('click', btn._dlHandler);
  });
}

function toggleUploadForm() { const f = document.getElementById('uploadForm'); if (f) f.style.display = f.style.display === 'none' ? 'block' : 'none'; }

async function loadArtistDashboard() {
  if (!currentProfile) return;
  const { data: myTracks } = await supabase.from('tracks').select('*').eq('artist_email', currentProfile.email);
  if (document.getElementById('artist-downloads')) document.getElementById('artist-downloads').textContent = myTracks?.reduce((s, t) => s + (t.downloads || 0), 0) || 0;
  if (document.getElementById('artist-balance')) document.getElementById('artist-balance').textContent = `₦${(currentProfile.balance || 0).toFixed(2)}`;
  if (document.getElementById('artist-balance-display')) document.getElementById('artist-balance-display').textContent = `₦${(currentProfile.balance || 0).toFixed(2)}`;
  if (document.getElementById('artist-tracks')) document.getElementById('artist-tracks').textContent = myTracks?.length || 0;
  if (document.getElementById('artist-credits')) document.getElementById('artist-credits').textContent = currentProfile.upload_credits || 0;
  const list = document.getElementById('artist-track-list');
  if (!list) return;
  if (!myTracks || myTracks.length === 0) list.innerHTML = '<p style="color:#888;text-align:center;padding:2rem;">No tracks</p>';
  else list.innerHTML = myTracks.map(t => `<div class="track-item-wide"><div><span style="font-weight:700;">${escapeHtml(t.title)}</span><span class="track-meta">${t.approved ? '✅ Approved' : '⏳ Pending'} • ${t.downloads || 0} downloads</span></div><div class="track-actions-mini"><button class="icon-btn-mini" data-play="${encodeURIComponent(t.mp3_url || '')}"><i class="fas fa-play"></i></button><button class="icon-btn-mini" style="color:#FF6B9D;" data-del="${t.id}"><i class="fas fa-trash"></i></button></div></div>`).join('');
  list.querySelectorAll('[data-play]').forEach(btn => btn.addEventListener('click', () => {
    const url = decodeURIComponent(btn.dataset.play || '');
    playPreview(url, '', '', '');
  }));
  list.querySelectorAll('[data-del]').forEach(btn => btn.addEventListener('click', async () => {
    if (!confirm('Delete?')) return;
    await supabase.from('tracks').delete().eq('id', btn.dataset.del);
    showToast('Deleted');
    loadArtistDashboard(); loadTracks();
  }));
}

async function uploadNewTrack(e) {
  e.preventDefault();
  if (!currentProfile) return showToast('Login first', 'error');
  if ((currentProfile.upload_credits || 0) <= 0) {
    showToast(`0 credits! Pay ₦${appSettings.upload_fee} via OPay/Sterling`, 'error');
    openPaymentModal('upload'); pendingEmail = currentProfile.email; pendingType = 'upload'; return;
  }
  const title = document.getElementById('new-title').value.trim();
  const artist = document.getElementById('new-artist').value.trim();
  const genre = document.getElementById('new-genre').value;
  const type = document.getElementById('new-type').value;
  const coverFile = document.getElementById('new-cover').files[0];
  const mp3File = document.getElementById('new-mp3').files[0];
  const btn = document.getElementById('upload-btn'); const prog = document.getElementById('upload-progress'); const bar = document.getElementById('upload-bar'); const status = document.getElementById('upload-status');
  if (!coverFile || !mp3File) { showToast('Select cover and mp3', 'error'); return; }
  btn.disabled = true; if (prog) prog.style.display = 'block'; if (bar) bar.style.width = '10%'; if (status) status.textContent = 'Uploading cover to Cloudinary...';
  try {
    const coverUrl = await uploadToCloudinary(coverFile, 'image'); if (bar) bar.style.width = '50%'; if (status) status.textContent = 'Uploading MP3 to Cloudinary...';
    const mp3Url = await uploadToCloudinary(mp3File, 'audio'); if (bar) bar.style.width = '90%';
    const { error } = await supabase.from('tracks').insert({ title, artist, artist_email: currentProfile.email, genre, type, cover_url: coverUrl, mp3_url: mp3Url, downloads: 0, approved: false });
    if (error) throw error;
    await supabase.from('profiles').update({ upload_credits: (currentProfile.upload_credits || 0) - 1 }).eq('id', currentProfile.id);
    currentProfile.upload_credits = (currentProfile.upload_credits || 0) - 1;
    if (bar) bar.style.width = '100%'; if (status) status.textContent = 'Done! Waiting approval'; showToast(`✅ "${title}" uploaded! ${currentProfile.upload_credits} credits left`);
    setTimeout(() => { if (prog) prog.style.display = 'none'; toggleUploadForm(); loadArtistDashboard(); loadTracks(); }, 1500);
  } catch (err) {
    showToast('❌ ' + (err.message || err), 'error');
    console.error(err);
  } finally { btn.disabled = false; }
}

async function requestWithdrawal() {
  const amount = parseFloat(document.getElementById('withdraw-amount').value);
  const bank = document.getElementById('bank-name').value;
  const acct = document.getElementById('acct-num').value;
  if (!amount || amount < 1000) return showToast('Min ₦1000', 'error');
  if (acct.length !== 10) return showToast('Invalid account', 'error');
  if ((currentProfile.balance || 0) < amount) return showToast('Insufficient', 'error');
  await supabase.from('withdrawals').insert({ artist_email: currentProfile.email, amount, bank_name: bank, account_number: acct, status: 'pending' });
  await supabase.from('profiles').update({ balance: (currentProfile.balance || 0) - amount }).eq('id', currentProfile.id);
  currentProfile.balance = (currentProfile.balance || 0) - amount;
  showToast(`Withdrawal ₦${amount} to ${bank} requested!`);
  loadArtistDashboard();
}

async function loadAdminDashboard() {
  const { data: allTracks } = await supabase.from('tracks').select('*').order('created_at', { ascending: false });
  const { data: pending } = await supabase.from('tracks').select('*').eq('approved', false);
  const { data: proofs } = await supabase.from('payment_proofs').select('*').order('created_at', { ascending: false }).limit(10);
  const { data: profiles } = await supabase.from('profiles').select('*');
  const adminProfile = (profiles || []).find(p => p.role === 'admin') || { balance: 0 };
  if (document.getElementById('admin-revenue')) document.getElementById('admin-revenue').textContent = `₦${(adminProfile.balance || 0).toFixed(2)}`;
  if (document.getElementById('admin-artists')) document.getElementById('admin-artists').textContent = (profiles || []).filter(p => p.role === 'artist').length || 0;
  if (document.getElementById('admin-tracks')) document.getElementById('admin-tracks').textContent = (allTracks || []).length || 0;
  if (document.getElementById('admin-pending')) document.getElementById('admin-pending').textContent = (pending || []).length || 0;
}

async function approveTrack(id) { await supabase.from('tracks').update({ approved: true }).eq('id', id); showToast('Approved'); loadAdminDashboard(); loadTracks(); }
async function rejectTrack(id) { await supabase.from('tracks').delete().eq('id', id); showToast('Rejected'); loadAdminDashboard(); }

async function saveAdminSettings() {
  const settings = {
    reg_fee: parseInt(document.getElementById('set-reg-fee').value),
    upload_fee: parseInt(document.getElementById('set-upload-fee').value),
    download_earn: parseInt(document.getElementById('set-download-earn').value),
    opay_account: document.getElementById('set-opay-acc').value.trim(),
    opay_name: document.getElementById('set-opay-name').value.trim(),
    sterling_account: document.getElementById('set-sterling-acc').value.trim(),
    sterling_name: document.getElementById('set-sterling-name').value.trim(),
    whatsapp_number: document.getElementById('set-whatsapp').value.trim(),
    cloud_name: document.getElementById('set-cloud-name').value.trim()
  };
  const { error } = await supabase.from('settings').update(settings).eq('id', 1);
  if (error) showToast(error.message, 'error'); else { showToast('✅ Saved to Supabase!'); loadSettings(); }
}

document.addEventListener('DOMContentLoaded', async () => {
  if (!supabase) {
    showToast('Supabase client not found - check script include', 'error');
    return;
  }
  if (!SUPABASE_URL || SUPABASE_ANON_KEY.includes('YOUR_ANON_KEY')) {
    showToast('⚠ Set your Supabase URL and Anon Key in localStorage or edit script.js', 'error');
    const setup = prompt('Enter your Supabase URL (https://...supabase.co) or cancel:');
    if (setup) { localStorage.setItem('nv_sb_url', setup); const anon = prompt('Enter your Supabase public anon key:'); if (anon) { localStorage.setItem('nv_sb_key', anon); location.reload(); } return; }
  }
  try {
    await loadSettings();
    await checkSession();
    await loadTracks();
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
      let to = null;
      searchInput.addEventListener('input', (e) => { clearTimeout(to); to = setTimeout(() => handleSearch(e.target.value), 300); });
    }
  } catch (err) { console.error('init error', err); }
});