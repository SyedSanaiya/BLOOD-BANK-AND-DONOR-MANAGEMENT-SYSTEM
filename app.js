
// ════════════════════════════════════
// APP STATE
// ════════════════════════════════════
const App = {
  currentUser: null,
  donors: [],
  requests: [],
  inventory: {
    'A+':  { pct: 78, units: 156 },
    'A−':  { pct: 42, units: 84 },
    'B+':  { pct: 65, units: 130 },
    'B−':  { pct: 18, units: 36 },
    'O+':  { pct: 82, units: 164 },
    'O−':  { pct: 12, units: 24 },
    'AB+': { pct: 55, units: 110 },
    'AB−': { pct: 22, units: 44 },
  },
  selectedSlot: null,
};

// Seed demo donors
App.donors = [
  { id: 1, first: 'Priya', last: 'Rajan', blood: 'O+', city: 'Bengaluru', phone: '+91 98765 00001', available: true, donations: 5 },
  { id: 2, first: 'Rahul', last: 'Mehta', blood: 'A+', city: 'Bengaluru', phone: '+91 98765 00002', available: true, donations: 3 },
  { id: 3, first: 'Sunita', last: 'Patil', blood: 'B+', city: 'Mumbai', phone: '+91 98765 00003', available: false, donations: 7 },
  { id: 4, first: 'Arjun', last: 'Verma', blood: 'O−', city: 'Delhi', phone: '+91 98765 00004', available: true, donations: 2 },
  { id: 5, first: 'Meera', last: 'Nair', blood: 'AB+', city: 'Bengaluru', phone: '+91 98765 00005', available: true, donations: 4 },
  { id: 6, first: 'Kiran', last: 'Kumar', blood: 'B−', city: 'Pune', phone: '+91 98765 00006', available: true, donations: 1 },
  { id: 7, first: 'Deepa', last: 'Singh', blood: 'A−', city: 'Chennai', phone: '+91 98765 00007', available: false, donations: 6 },
  { id: 8, first: 'Vikram', last: 'Joshi', blood: 'AB−', city: 'Hyderabad', phone: '+91 98765 00008', available: true, donations: 3 },
];

// Seed demo requests
App.requests = [
  { id: 1, patient: 'Rakesh M.', blood: 'O−', units: 2, urgency: 'critical', hospital: 'AIIMS Delhi', contact: '+91 99001 23456', time: '2 hrs ago', status: 'open' },
  { id: 2, patient: 'Ananya S.', blood: 'B+', units: 1, urgency: 'moderate', hospital: 'Manipal Hospital, Bengaluru', contact: '+91 80001 23456', time: '4 hrs ago', status: 'matched' },
  { id: 3, patient: 'Suresh K.', blood: 'A+', units: 3, urgency: 'normal', hospital: 'KEM Hospital, Mumbai', contact: '+91 22001 23456', time: '6 hrs ago', status: 'fulfilled' },
  { id: 4, patient: 'Fatima B.', blood: 'AB−', units: 2, urgency: 'critical', hospital: 'CMC Vellore', contact: '+91 41601 23456', time: '1 hr ago', status: 'open' },
  { id: 5, patient: 'Gopal R.', blood: 'O+', units: 1, urgency: 'moderate', hospital: 'Apollo Hospitals, Chennai', contact: '+91 44001 23456', time: '8 hrs ago', status: 'matched' },
];

// Blood compatibility matrix
const COMPAT = {
  'O−':  { 'O−': true,  'O+': true,  'A−': true,  'A+': true,  'B−': true,  'B+': true,  'AB−': true, 'AB+': true },
  'O+':  { 'O+': true,  'A+': true,  'B+': true,  'AB+': true },
  'A−':  { 'A−': true,  'A+': true,  'AB−': true, 'AB+': true },
  'A+':  { 'A+': true,  'AB+': true },
  'B−':  { 'B−': true,  'B+': true,  'AB−': true, 'AB+': true },
  'B+':  { 'B+': true,  'AB+': true },
  'AB−': { 'AB−': true, 'AB+': true },
  'AB+': { 'AB+': true },
};

const BLOOD_TYPES = ['O−','O+','A−','A+','B−','B+','AB−','AB+'];

// ════════════════════════════════════
// MODAL HELPERS
// ════════════════════════════════════
function openModal(id) {
  document.getElementById(id).classList.add('active');
  document.body.style.overflow = 'hidden';
  if (id === 'requestBoardModal') renderRequestBoard();
  if (id === 'dashboardModal') renderDashboard();
  if (id === 'compatModal') renderCompatTable();
  if (id === 'donorSearchModal') searchDonors();
}
function closeModal(id) {
  document.getElementById(id).classList.remove('active');
  document.body.style.overflow = '';
}
function switchModal(closeId, openId) {
  closeModal(closeId);
  openModal(openId);
}

document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', function(e) {
    if (e.target === this) closeModal(this.id);
  });
});
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') document.querySelectorAll('.modal-overlay.active').forEach(m => closeModal(m.id));
});

// ════════════════════════════════════
// TOAST NOTIFICATIONS
// ════════════════════════════════════
function showToast(msg, type = 'info', duration = 3500) {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  const icons = { success: '✓', error: '✕', info: 'ℹ' };
  toast.innerHTML = `<span style="font-size:16px; flex-shrink:0;">${icons[type]}</span><span>${msg}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'toastOut 0.3s ease both';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ════════════════════════════════════
// AUTH
// ════════════════════════════════════
function handleRegister() {
  const first = document.getElementById('regFirst').value.trim();
  const last = document.getElementById('regLast').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const phone = document.getElementById('regPhone').value.trim();
  const blood = document.getElementById('regBlood').value;
  const age = document.getElementById('regAge').value;
  const city = document.getElementById('regCity').value.trim();
  const pass = document.getElementById('regPassword').value;

  if (!first || !last || !email || !blood || !age || !city || !pass) {
    showToast('Please fill in all required fields.', 'error'); return;
  }
  if (parseInt(age) < 18 || parseInt(age) > 65) {
    showToast('Donors must be between 18 and 65 years old.', 'error'); return;
  }

  const newDonor = {
    id: App.donors.length + 1,
    first, last, email, phone, blood, age: parseInt(age), city, pass,
    available: true, donations: 0,
    donationHistory: [],
    registeredAt: new Date().toISOString(),
  };
  App.donors.push(newDonor);
  App.currentUser = newDonor;
  closeModal('registerModal');
  updateNavForUser();
  updateDonorCount();
  showToast(`Welcome, ${first}! Your account has been created. 🎉`, 'success');
}

function handleLogin() {
  const email = document.getElementById('loginEmail').value.trim();
  const pass = document.getElementById('loginPassword').value;

  // Demo shortcut
  if (email === 'demo@lifeflow.in' && pass === 'demo') {
    App.currentUser = {
      id: 99, first: 'Arjun', last: 'Sharma', email, phone: '+91 98765 43210',
      blood: 'O+', age: 28, city: 'Bengaluru', available: true, donations: 4,
      donationHistory: [
        { date: '2025-10-12', center: 'LifeFlow Centre – Koramangala', type: 'Whole Blood', status: 'Completed' },
        { date: '2025-07-04', center: 'LifeFlow Centre – Indiranagar', type: 'Whole Blood', status: 'Completed' },
        { date: '2025-04-01', center: 'NIMHANS Blood Bank', type: 'Platelets', status: 'Completed' },
        { date: '2025-01-15', center: 'LifeFlow Centre – Whitefield', type: 'Whole Blood', status: 'Completed' },
      ],
      registeredAt: '2024-12-01T00:00:00.000Z',
    };
    closeModal('loginModal');
    updateNavForUser();
    showToast('Welcome back, Arjun! 👋', 'success');
    return;
  }

  const found = App.donors.find(d => d.email === email && d.pass === pass);
  if (!found) { showToast('Invalid email or password.', 'error'); return; }
  App.currentUser = found;
  closeModal('loginModal');
  updateNavForUser();
  showToast(`Welcome back, ${found.first}! 👋`, 'success');
}

function handleLogout() {
  App.currentUser = null;
  closeModal('dashboardModal');
  const navActions = document.getElementById('navActions');
  navActions.innerHTML = `
    <button class="btn-ghost" onclick="openModal('loginModal')">Login</button>
    <button class="btn-primary" onclick="openModal('registerModal')">Register</button>
  `;
  showToast('You have been signed out.', 'info');
}

function updateNavForUser() {
  if (!App.currentUser) return;
  const u = App.currentUser;
  const navActions = document.getElementById('navActions');
  navActions.innerHTML = `
    <div class="nav-user-info">
      <div class="nav-user-avatar" onclick="openModal('dashboardModal')" title="Open Dashboard">${u.first[0]}${u.last[0]}</div>
      <span class="nav-user-name">${u.first}</span>
    </div>
    <button class="btn-primary" onclick="openModal('dashboardModal')">Dashboard</button>
  `;
}

// ════════════════════════════════════
// INVENTORY RENDER
// ════════════════════════════════════
function renderInventory() {
  const grid = document.getElementById('inventoryGrid');
  grid.innerHTML = '';
  Object.entries(App.inventory).forEach(([type, data]) => {
    const pct = data.pct;
    const barClass = pct >= 60 ? 'bar-high' : pct >= 30 ? 'bar-med' : 'bar-low';
    const statusClass = pct >= 60 ? 'status-high' : pct >= 30 ? 'status-med' : 'status-low';
    const statusText = pct >= 60 ? 'Available' : pct >= 30 ? 'Limited' : 'Critical';
    grid.innerHTML += `
      <div class="inv-card" onclick="openModal('requestModal')" title="Request ${type}">
        <div class="inv-type">${type}</div>
        <div class="inv-bar-wrap"><div class="inv-bar ${barClass}" style="width:0%" data-target="${pct}%"></div></div>
        <div class="inv-pct">${pct}% · ${data.units} units</div>
        <div class="inv-status ${statusClass}">${statusText}</div>
      </div>`;
  });
  // Animate bars after render
  setTimeout(() => {
    document.querySelectorAll('.inv-bar[data-target]').forEach(bar => {
      bar.style.width = bar.getAttribute('data-target');
    });
  }, 100);
}

// ════════════════════════════════════
// BLOOD REQUEST
// ════════════════════════════════════
function handleBloodRequest() {
  const patient = document.getElementById('reqPatient').value.trim();
  const blood = document.getElementById('reqBlood').value;
  const units = document.getElementById('reqUnits').value;
  const urgency = document.getElementById('reqUrgency').value;
  const hospital = document.getElementById('reqHospital').value.trim();
  const contact = document.getElementById('reqContact').value.trim();

  if (!patient || !blood || !units || !urgency || !hospital || !contact) {
    showToast('Please fill in all required fields.', 'error'); return;
  }

  const newReq = {
    id: App.requests.length + 1, patient, blood, units: parseInt(units), urgency,
    hospital, contact, time: 'Just now', status: 'open',
    notes: document.getElementById('reqNotes').value.trim(),
  };
  App.requests.unshift(newReq);

  // Update live ticker
  const ticker = document.getElementById('tickerText');
  const msg = `🔴 ${blood} blood needed urgently at ${hospital}`;
  ticker.textContent = msg + ' &nbsp;·&nbsp; ' + ticker.textContent + ' &nbsp;·&nbsp; ' + msg;

  closeModal('requestModal');
  showToast(`Request submitted! We're matching donors for ${patient}.`, 'success');

  // Clear fields
  ['reqPatient','reqBlood','reqUnits','reqUrgency','reqHospital','reqContact','reqNotes'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
}

// ════════════════════════════════════
// REQUEST BOARD
// ════════════════════════════════════
function renderRequestBoard() {
  const board = document.getElementById('requestBoard');
  if (!App.requests.length) { board.innerHTML = '<div class="history-empty">No active requests.</div>'; return; }
  board.innerHTML = App.requests.map(r => {
    const urgencyClass = r.urgency === 'critical' ? 'req-critical' : r.urgency === 'moderate' ? 'req-moderate' : 'req-normal';
    const statusClass = r.status === 'open' ? 'req-open' : r.status === 'matched' ? 'req-matched' : 'req-fulfilled';
    const statusText = { open: 'Open', matched: 'Matched', fulfilled: 'Fulfilled' }[r.status];
    return `
      <div class="request-item">
        <div class="request-urgency ${urgencyClass}"></div>
        <div class="request-info">
          <h4>${r.patient} — ${r.blood} (${r.units} unit${r.units > 1 ? 's' : ''})</h4>
          <p>${r.hospital} · ${r.time} · ${r.contact}</p>
        </div>
        <span class="req-status-badge ${statusClass}">${statusText}</span>
        ${r.status === 'open' && App.currentUser ? `<button class="donor-contact-btn" onclick="respondToRequest(${r.id})">Respond</button>` : ''}
      </div>`;
  }).join('');
}

function respondToRequest(id) {
  if (!App.currentUser) { showToast('Please login to respond to requests.', 'error'); return; }
  const req = App.requests.find(r => r.id === id);
  if (req) {
    req.status = 'matched';
    showToast(`You've responded to the request for ${req.patient}. The hospital will contact you shortly.`, 'success');
    renderRequestBoard();
  }
}

// ════════════════════════════════════
// DONOR SEARCH
// ════════════════════════════════════
function searchDonors() {
  const city = (document.getElementById('searchCity').value || '').trim().toLowerCase();
  const blood = document.getElementById('searchBlood').value;
  const results = document.getElementById('donorResults');

  let filtered = App.donors.filter(d => {
    const cityMatch = !city || d.city.toLowerCase().includes(city);
    const bloodMatch = !blood || d.blood === blood;
    return cityMatch && bloodMatch;
  });

  if (!filtered.length) {
    results.innerHTML = '<div class="history-empty">No donors found matching your criteria. Try a broader search.</div>';
    return;
  }

  results.innerHTML = filtered.map(d => `
    <div class="donor-card">
      <div class="donor-avatar">${d.first[0]}${d.last[0]}</div>
      <div class="donor-details">
        <h4>${d.first} ${d.last}</h4>
        <p>${d.city} · ${d.donations} donation${d.donations !== 1 ? 's' : ''}</p>
        ${d.available ? '<span class="donor-available">● Available</span>' : '<span style="font-size:11px; color:var(--muted);">On cooldown</span>'}
      </div>
      <span class="donor-blood-badge">${d.blood}</span>
      <button class="donor-contact-btn" onclick="contactDonor(${d.id})">${d.available ? 'Contact' : 'Notify'}</button>
    </div>`).join('');
}

function contactDonor(id) {
  const donor = App.donors.find(d => d.id === id);
  if (!donor) return;
  if (!App.currentUser) { showToast('Please login to contact donors.', 'info'); openModal('loginModal'); return; }
  showToast(`Contact request sent to ${donor.first} ${donor.last} (${donor.blood}). They will be notified.`, 'success');
}

// ════════════════════════════════════
// BLOOD BANK FINDER
// ════════════════════════════════════
const BLOOD_BANKS = [
  { name: 'LifeFlow Centre – Koramangala', city: 'bengaluru', dist: 2.1, address: '80 Feet Rd, Koramangala', hours: 'Mon–Sat, 8am–6pm', types: ['A+','B+','O+','AB+','O−'] },
  { name: 'LifeFlow Centre – Indiranagar', city: 'bengaluru', dist: 3.8, address: '100 Feet Rd, Indiranagar', hours: 'Mon–Sun, 7am–8pm', types: ['A+','A−','B+','O+','O−','AB+'] },
  { name: 'NIMHANS Blood Bank', city: 'bengaluru', dist: 5.4, address: 'Hosur Rd, Lakkasandra', hours: 'Mon–Fri, 9am–5pm', types: ['All types'] },
  { name: 'Victoria Hospital Blood Bank', city: 'bengaluru', dist: 7.2, address: 'Kalasipalya, Bengaluru', hours: 'Mon–Sun, 24 hrs', types: ['All types'] },
  { name: 'Lilavati Hospital Blood Bank', city: 'mumbai', dist: 1.5, address: 'A-791, Bandra Reclamation, Mumbai', hours: 'Mon–Sun, 24 hrs', types: ['All types'] },
  { name: 'KEM Hospital Blood Bank', city: 'mumbai', dist: 3.2, address: 'Acharya Donde Marg, Parel', hours: 'Mon–Sun, 24 hrs', types: ['All types'] },
  { name: 'AIIMS Blood Bank', city: 'delhi', dist: 0.8, address: 'Sri Aurobindo Marg, New Delhi', hours: 'Mon–Sun, 24 hrs', types: ['All types'] },
  { name: 'Safdarjung Hospital Blood Bank', city: 'delhi', dist: 2.9, address: 'Ansari Nagar, New Delhi', hours: 'Mon–Sun, 24 hrs', types: ['All types'] },
];

function searchBloodBanks() {
  const city = (document.getElementById('bankCity').value || '').trim().toLowerCase();
  const blood = document.getElementById('bankBlood').value;

  if (!city) { showToast('Please enter your city.', 'error'); return; }

  let results = BLOOD_BANKS.filter(b => b.city.includes(city));

  if (!results.length) {
    // Generic response for unknown city
    results = [
      { name: `LifeFlow Partner Centre – ${document.getElementById('bankCity').value}`, dist: 3.5, address: 'City General Hospital Complex', hours: 'Mon–Sun, 8am–6pm', types: ['A+','B+','O+','O−'] },
      { name: `District Blood Bank – ${document.getElementById('bankCity').value}`, dist: 6.1, address: 'Government Hospital Road', hours: 'Mon–Fri, 9am–5pm', types: ['All types'] },
    ];
  }

  const campList = document.getElementById('campResults');
  campList.innerHTML = results.map(b => `
    <div class="camp-card">
      <div class="camp-header">
        <div class="camp-name">${b.name}</div>
        <div class="camp-km">${b.dist} km away</div>
      </div>
      <div class="camp-details">📍 ${b.address}<br>🕐 ${b.hours}</div>
      <div class="camp-types">${b.types.map(t => `<span class="camp-type-tag">${t}</span>`).join('')}</div>
    </div>`).join('');
}

// ════════════════════════════════════
// ELIGIBILITY CHECKER
// ════════════════════════════════════
function checkEligibility() {
  const age = parseInt(document.getElementById('elAge').value);
  const weight = parseFloat(document.getElementById('elWeight').value);
  const lastDonation = document.getElementById('elLastDonation').value;
  const fever = document.getElementById('elFever').value;
  const medication = document.getElementById('elMedication').value;
  const tattoo = document.getElementById('elTattoo').value;
  const pregnant = document.getElementById('elPregnant').value;

  const result = document.getElementById('eligibilityResult');
  result.style.display = 'block';

  const issues = [];
  if (!age) { showToast('Please enter your age.', 'error'); return; }
  if (age < 18 || age > 65) issues.push('Age must be between 18 and 65.');
  if (weight && weight < 45) issues.push('Weight must be at least 45 kg.');
  if (fever === 'yes') issues.push('You had a fever/cold recently. Please wait 7 days after recovery.');
  if (medication === 'yes') issues.push('Please consult a doctor — some medications may prevent donation.');
  if (tattoo === 'yes') issues.push('Recent tattoo/piercing (< 6 months) makes you temporarily ineligible.');
  if (pregnant === 'yes') issues.push('You cannot donate during pregnancy or breastfeeding.');

  // Check 90-day cooldown
  if (lastDonation) {
    const last = new Date(lastDonation);
    const now = new Date();
    const daysDiff = Math.floor((now - last) / (1000 * 60 * 60 * 24));
    if (daysDiff < 90) issues.push(`You donated ${daysDiff} days ago. Please wait at least 90 days (${90 - daysDiff} more days).`);
  }

  if (issues.length === 0) {
    result.className = 'eligibility-result eligible';
    result.innerHTML = `<h4>✓ You are eligible to donate!</h4>You meet all the basic requirements. Visit your nearest LifeFlow centre or <button onclick="openModal('dashboardModal')" style="background:none; border:none; color:var(--crimson); font-weight:600; cursor:pointer; font-family:inherit; font-size:14px;">book a slot</button> in your dashboard.`;
    showToast('Great news! You are eligible to donate blood.', 'success');
  } else {
    result.className = 'eligibility-result ineligible';
    result.innerHTML = `<h4>⚠ Not eligible right now</h4><ul style="margin:8px 0 0 16px;">${issues.map(i => `<li>${i}</li>`).join('')}</ul>`;
  }
}

// ════════════════════════════════════
// DASHBOARD
// ════════════════════════════════════
function renderDashboard() {
  if (!App.currentUser) { closeModal('dashboardModal'); openModal('loginModal'); return; }
  const u = App.currentUser;
  document.getElementById('dashAvatar').textContent = u.first[0] + u.last[0];
  document.getElementById('dashName').textContent = `${u.first} ${u.last}`;
  document.getElementById('dashInfo').textContent = `${u.blood} · ${u.city}`;
  document.getElementById('statDonations').textContent = u.donations;
  document.getElementById('statLives').textContent = u.donations * 3;
  document.getElementById('certName').textContent = `${u.first} ${u.last}`;
  document.getElementById('certDonations').textContent = u.donations;
  document.getElementById('certLives').textContent = u.donations * 3;

  // Next eligible
  const history = u.donationHistory || [];
  if (history.length > 0) {
    const last = new Date(history[0].date);
    const nextEligible = new Date(last.getTime() + 90 * 24 * 60 * 60 * 1000);
    const now = new Date();
    const daysLeft = Math.max(0, Math.ceil((nextEligible - now) / (1000 * 60 * 60 * 24)));
    document.getElementById('statNext').textContent = daysLeft > 0 ? `${daysLeft}d` : 'Now!';
  } else {
    document.getElementById('statNext').textContent = 'Now!';
  }

  // Render history
  const histList = document.getElementById('historyList');
  if (!history.length) {
    histList.innerHTML = '<div class="history-empty">No donations yet. <a onclick="switchTab(\'schedule\')" style="color:var(--crimson); font-weight:600; cursor:pointer;">Book your first donation →</a></div>';
  } else {
    histList.innerHTML = history.map(h => `
      <div class="history-item">
        <div class="history-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--crimson)" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg></div>
        <div class="history-info"><h4>${h.type}</h4><p>${h.center}</p></div>
        <div class="history-date">${formatDate(h.date)}</div>
      </div>`).join('');
  }

  // Overview activity (same as history but limited)
  const activity = document.getElementById('overviewActivity');
  if (!history.length) {
    activity.innerHTML = '<div class="history-empty" style="padding:20px;">No activity yet. Complete your first donation to see it here!</div>';
  } else {
    activity.innerHTML = `<div class="history-list">${history.slice(0,3).map(h => `
      <div class="history-item">
        <div class="history-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--crimson)" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg></div>
        <div class="history-info"><h4>${h.type} — ${h.status}</h4><p>${h.center}</p></div>
        <div class="history-date">${formatDate(h.date)}</div>
      </div>`).join('')}</div>`;
  }

  // Profile grid
  document.getElementById('profileGrid').innerHTML = `
    <div class="profile-field"><label>Full Name</label><span>${u.first} ${u.last}</span></div>
    <div class="profile-field"><label>Blood Type</label><span>${u.blood}</span></div>
    <div class="profile-field"><label>Email</label><span>${u.email}</span></div>
    <div class="profile-field"><label>Age</label><span>${u.age || '—'}</span></div>
    <div class="profile-field"><label>Phone</label><span>${u.phone || '—'}</span></div>
    <div class="profile-field"><label>City</label><span>${u.city}</span></div>
    <div class="profile-field"><label>Member Since</label><span>${u.registeredAt ? formatDate(u.registeredAt.split('T')[0]) : '—'}</span></div>
    <div class="profile-field"><label>Total Donations</label><span>${u.donations}</span></div>`;

  if (u.phone) document.getElementById('profilePhone').value = u.phone;
  if (u.city) document.getElementById('profileCity').value = u.city;

  renderScheduleSlots();
}

function switchTab(name) {
  document.querySelectorAll('.dash-tab').forEach((t, i) => {
    const names = ['overview','history','schedule','profile','certificate'];
    t.classList.toggle('active', names[i] === name);
  });
  document.querySelectorAll('.dash-tab-content').forEach(c => {
    c.classList.toggle('active', c.id === 'tab-' + name);
  });
}

function renderScheduleSlots() {
  const grid = document.getElementById('scheduleGrid');
  const slots = [];
  const now = new Date();
  const times = ['9:00 AM', '11:00 AM', '2:00 PM', '4:00 PM', '6:00 PM'];
  for (let i = 0; i < 6; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() + i + 1);
    const dayStr = d.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' });
    const time = times[Math.floor(Math.random() * times.length)];
    const unavailable = Math.random() < 0.2;
    slots.push({ day: dayStr, time, unavailable });
  }
  grid.innerHTML = slots.map((s, i) => `
    <div class="schedule-slot${s.unavailable ? ' unavailable' : ''}" onclick="${s.unavailable ? '' : `selectSlot(this, ${i})`}">
      <div class="schedule-date">${s.day}</div>
      <div class="schedule-time">${s.time}</div>
      ${s.unavailable ? '<div style="font-size:10px;margin-top:3px;color:inherit;">Full</div>' : ''}
    </div>`).join('');
}

function selectSlot(el, idx) {
  document.querySelectorAll('.schedule-slot').forEach(s => s.classList.remove('selected'));
  el.classList.add('selected');
  App.selectedSlot = idx;
}

function bookSlot() {
  if (App.selectedSlot === null) { showToast('Please select a time slot.', 'error'); return; }
  const center = document.getElementById('scheduleCenter').value;
  const slot = document.querySelectorAll('.schedule-slot')[App.selectedSlot];
  const date = slot.querySelector('.schedule-date').textContent;
  const time = slot.querySelector('.schedule-time').textContent;

  if (App.currentUser) {
    if (!App.currentUser.donationHistory) App.currentUser.donationHistory = [];
    const newEntry = {
      date: new Date().toISOString().split('T')[0],
      center,
      type: 'Whole Blood (Scheduled)',
      status: 'Scheduled',
    };
    App.currentUser.donationHistory.unshift(newEntry);
    App.selectedSlot = null;
    renderDashboard();
    switchTab('history');
  }
  showToast(`Booking confirmed! ${date} at ${time} — ${center}`, 'success');
}

function updateProfile() {
  if (!App.currentUser) return;
  const phone = document.getElementById('profilePhone').value.trim();
  const city = document.getElementById('profileCity').value.trim();
  const avail = document.getElementById('profileAvail').value;
  if (phone) App.currentUser.phone = phone;
  if (city) App.currentUser.city = city;
  App.currentUser.available = avail === 'available';
  renderDashboard();
  showToast('Profile updated successfully!', 'success');
}

function downloadCert() {
  showToast('Certificate downloaded as PDF! (Demo mode)', 'success');
}

// ════════════════════════════════════
// BLOOD COMPATIBILITY TABLE
// ════════════════════════════════════
function renderCompatTable() {
  const table = document.getElementById('compatTable');
  const types = ['O−','O+','A−','A+','B−','B+','AB−','AB+'];
  let html = '<tr><th>Donor ↓ / Recipient →</th>' + types.map(t => `<th>${t}</th>`).join('') + '</tr>';
  types.forEach(donor => {
    html += `<tr><td style="font-weight:700; color:var(--charcoal);">${donor}</td>`;
    types.forEach(recip => {
      const ok = COMPAT[donor] && COMPAT[donor][recip];
      html += `<td class="${ok ? 'compat-yes' : 'compat-no'}">${ok ? '✓' : '·'}</td>`;
    });
    html += '</tr>';
  });
  table.innerHTML = html;
}

function checkCompat() {
  const donor = document.getElementById('compatDonor').value;
  const recip = document.getElementById('compatRecipient').value;
  const result = document.getElementById('compatResult');
  if (!donor || !recip) { result.textContent = 'Please select both blood types.'; result.style.color = 'var(--muted)'; return; }
  const ok = COMPAT[donor] && COMPAT[donor][recip];
  result.textContent = ok ? `✓ ${donor} can donate to ${recip}` : `✕ ${donor} cannot donate to ${recip}`;
  result.style.color = ok ? '#4CAF50' : 'var(--crimson)';
}

// ════════════════════════════════════
// UTILITY
// ════════════════════════════════════
function scrollToSection(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth' });
}

function formatDate(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function updateDonorCount() {
  const el = document.getElementById('donorCount');
  const target = App.donors.length < 5 ? 250000 + App.donors.length : 250000;
  el.textContent = target.toLocaleString('en-IN');
}

// ════════════════════════════════════
// COUNTER ANIMATION
// ════════════════════════════════════
function animateCounter(el, target, duration) {
  const start = performance.now();
  const step = (now) => {
    const progress = Math.min((now - start) / duration, 1);
    const ease = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.floor(ease * target).toLocaleString();
    if (progress < 1) requestAnimationFrame(step);
    else el.textContent = target.toLocaleString();
  };
  requestAnimationFrame(step);
}

// ════════════════════════════════════
// CUSTOM CURSOR
// ════════════════════════════════════
const cursor = document.getElementById('cursor');
const ring = document.getElementById('cursorRing');
document.addEventListener('mousemove', e => {
  cursor.style.left = e.clientX + 'px';
  cursor.style.top  = e.clientY + 'px';
  setTimeout(() => {
    ring.style.left = e.clientX + 'px';
    ring.style.top  = e.clientY + 'px';
  }, 80);
});
document.addEventListener('mousedown', () => cursor.style.transform = 'translate(-50%, -50%) scale(1.6)');
document.addEventListener('mouseup',   () => cursor.style.transform = 'translate(-50%, -50%) scale(1)');

// ════════════════════════════════════
// SCROLL REVEAL
// ════════════════════════════════════
const observer = new IntersectionObserver(entries => {
  entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('visible'); });
}, { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach(r => observer.observe(r));

// ════════════════════════════════════
// NAV SHADOW ON SCROLL
// ════════════════════════════════════
window.addEventListener('scroll', () => {
  document.querySelector('nav').style.boxShadow = window.scrollY > 20 ? '0 4px 30px rgba(0,0,0,0.08)' : 'none';
});

// ════════════════════════════════════
// SIMULATED LIVE INVENTORY FLUCTUATION
// ════════════════════════════════════
function fluctuateInventory() {
  const types = Object.keys(App.inventory);
  const randomType = types[Math.floor(Math.random() * types.length)];
  const delta = (Math.random() < 0.5 ? -1 : 1) * Math.floor(Math.random() * 5 + 1);
  App.inventory[randomType].pct = Math.max(5, Math.min(99, App.inventory[randomType].pct + delta));
  App.inventory[randomType].units = Math.round(App.inventory[randomType].pct * 2);
  renderInventory();

  // Update hero badges
  const badgeMap = { 'A+': 'badge-Apos', 'O−': 'badge-Oneg', 'B+': 'badge-Bpos', 'AB+': 'badge-ABpos' };
  Object.entries(badgeMap).forEach(([type, id]) => {
    const el = document.getElementById(id);
    if (!el) return;
    const pct = App.inventory[type]?.pct ?? 50;
    if (pct >= 60) { el.textContent = 'Available'; el.className = 'avail ok'; }
    else if (pct >= 30) { el.textContent = 'Limited'; el.className = 'avail low'; }
    else { el.textContent = 'Critical'; el.className = 'avail crit'; }
  });
}
setInterval(fluctuateInventory, 8000);

// ════════════════════════════════════
// INIT
// ════════════════════════════════════
window.addEventListener('DOMContentLoaded', () => {
  renderInventory();
  renderCompatTable();

  // Animate hero counter
  setTimeout(() => animateCounter(document.getElementById('counter'), 1247, 2000), 800);

  // Animate donor count
  updateDonorCount();

  // Show welcome toast after 2s
  setTimeout(() => showToast('💉 Tip: Use demo@lifeflow.in / demo to login instantly', 'info', 5000), 2000);
});
