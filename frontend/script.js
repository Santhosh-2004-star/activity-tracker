// ==================== API CONFIG ====================
const API_URL = "http://localhost:5000/api"; // Change this to your backend URL when deploying

// ==================== STATE ====================
let state = {
  currentUser: null,
  activities: [],
  filters: {
    type: 'all',
    search: '',
    month: '',
    year: ''
  },
  editId: null,
  userId: null
};

// ==================== INIT ====================
document.addEventListener("DOMContentLoaded", () => {
  console.log("App Loaded");
  setupEventListeners();
  populateYearSelect();
  checkSession();
  setDefaultDates();
});

// ==================== AUTH FUNCTIONS ====================
async function login() {
  const username = document.getElementById('loginUsername').value.trim();
  const password = document.getElementById('loginPassword').value;

  if (!username || !password) {
    return showToast("Please enter both username and password", "error");
  }

  showLoading(true);

  try {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password })
    });

    const data = await res.json();
    
    if (!res.ok) {
      throw new Error(data.msg || "Login failed");
    }

    // Store auth data
    localStorage.setItem("token", data.token);
    localStorage.setItem("userId", data.userId);
    localStorage.setItem("username", data.username);
    
    state.currentUser = { id: data.userId, username: data.username };
    state.userId = data.userId;

    // Update welcome message
    document.getElementById('welcomeUser').innerText = data.username;
    
    // Show main app
    showMainApp();
    
    // Fetch activities
    await fetchActivities();
    
    showToast(`Welcome back, ${data.username}!`, "success");

  } catch (err) {
    console.error("Login error:", err);
    showToast(err.message, "error");
  } finally {
    showLoading(false);
  }
}

async function register() {
  const username = document.getElementById('regUsername').value.trim();
  const password = document.getElementById('regPassword').value;
  const confirm = document.getElementById('regConfirmPassword').value;

  // Validation
  if (!username || !password || !confirm) {
    return showToast("Please fill all fields", "error");
  }

  if (username.length < 3) {
    return showToast("Username must be at least 3 characters", "error");
  }

  if (password.length < 6) {
    return showToast("Password must be at least 6 characters", "error");
  }

  if (password !== confirm) {
    return showToast("Passwords don't match", "error");
  }

  showLoading(true);

  try {
    const res = await fetch(`${API_URL}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password })
    });

    const data = await res.json();
    
    if (!res.ok) {
      throw new Error(data.msg || "Registration failed");
    }

    showToast("Registration successful! Please login.", "success");
    
    // Clear form
    document.getElementById('regUsername').value = '';
    document.getElementById('regPassword').value = '';
    document.getElementById('regConfirmPassword').value = '';
    
    // Switch to login form
    showLogin();

  } catch (err) {
    console.error("Registration error:", err);
    showToast(err.message, "error");
  } finally {
    showLoading(false);
  }
}

function logout() {
  // Clear storage
  localStorage.removeItem("token");
  localStorage.removeItem("userId");
  localStorage.removeItem("username");
  
  // Reset state
  state.currentUser = null;
  state.userId = null;
  state.activities = [];
  state.editId = null;
  
  // Show login screen
  showLogin();
  
  showToast("Logged out successfully", "info");
}

function checkSession() {
  const token = localStorage.getItem("token");
  const userId = localStorage.getItem("userId");
  const username = localStorage.getItem("username");
  
  if (token && userId && username) {
    state.currentUser = { id: userId, username: username };
    state.userId = userId;
    document.getElementById('welcomeUser').innerText = username;
    showMainApp();
    fetchActivities();
  }
}

// ==================== ACTIVITY CRUD OPERATIONS ====================
async function fetchActivities() {
  const token = localStorage.getItem("token");
  const userId = state.userId;

  if (!token || !userId) {
    console.log("No token or userId found");
    return;
  }

  showLoading(true);

  try {
    const res = await fetch(`${API_URL}/activities/${userId}`, {
      method: "GET",
      headers: { 
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json"
      }
    });

    if (res.status === 401) {
      // Token expired or invalid
      logout();
      showToast("Session expired. Please login again.", "error");
      return;
    }

    const data = await res.json();
    
    if (!res.ok) {
      throw new Error(data.msg || "Failed to fetch activities");
    }
    
    state.activities = Array.isArray(data) ? data : [];
    
    // Apply all filters and render
    applyAllFilters();
    updateDashboard();

  } catch (err) {
    console.error("Fetch activities error:", err);
    showToast(err.message, "error");
    state.activities = [];
    renderTable();
  } finally {
    showLoading(false);
  }
}

async function addActivity() {
  const date = document.getElementById('date').value;
  const time = document.getElementById('time').value;
  const activity = document.getElementById('activity').value.trim();

  if (!date || !time || !activity) {
    return showToast("Please fill all fields", "error");
  }

  const token = localStorage.getItem("token");
  const userId = state.userId;

  if (!token || !userId) {
    showToast("Please login again", "error");
    return;
  }

  showLoading(true);

  try {
    let res;
    const activityData = {
      userId,
      date,
      time,
      activity,
      status: "pending"
    };

    if (state.editId) {
      // UPDATE existing activity
      res = await fetch(`${API_URL}/activities/${state.editId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ date, time, activity })
      });
    } else {
      // ADD new activity
      res = await fetch(`${API_URL}/activities`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify(activityData)
      });
    }

    const data = await res.json();
    
    if (!res.ok) {
      throw new Error(data.msg || "Operation failed");
    }

    showToast(state.editId ? "Activity updated successfully!" : "Activity added successfully!", "success");

    // Reset edit mode
    if (state.editId) {
      state.editId = null;
      document.getElementById('cancelBtn').style.display = 'none';
      document.getElementById('addBtn').innerHTML = '<i class="fas fa-plus"></i> Add';
    }
    
    // Clear form
    clearForm();
    
    // Refresh activities list
    await fetchActivities();

  } catch (err) {
    console.error("Add/Update activity error:", err);
    showToast(err.message, "error");
  } finally {
    showLoading(false);
  }
}

async function deleteActivity(id) {
  const token = localStorage.getItem("token");

  showConfirm("Are you sure you want to delete this activity?", async () => {
    showLoading(true);
    try {
      const res = await fetch(`${API_URL}/activities/${id}`, {
        method: "DELETE",
        headers: { 
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        }
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.msg || "Delete failed");
      }
      
      showToast("Activity deleted successfully", "success");
      await fetchActivities();

    } catch (err) {
      console.error("Delete error:", err);
      showToast(err.message, "error");
    } finally {
      showLoading(false);
    }
  });
}

async function toggleStatus(id) {
  const token = localStorage.getItem("token");
  const activity = state.activities.find(a => a._id === id);
  if (!activity) return;

  const newStatus = activity.status === "completed" ? "pending" : "completed";

  showLoading(true);
  try {
    const res = await fetch(`${API_URL}/activities/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({ ...activity, status: newStatus })
    });

    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.msg || "Update failed");
    }
    
    showToast(`Status changed to ${newStatus}`, "success");
    await fetchActivities();

  } catch (err) {
    console.error("Toggle status error:", err);
    showToast(err.message, "error");
  } finally {
    showLoading(false);
  }
}

function editActivity(id) {
  const activity = state.activities.find(a => a._id === id);
  if (!activity) return;

  // Fill form with activity data
  document.getElementById('date').value = activity.date;
  document.getElementById('time').value = activity.time;
  document.getElementById('activity').value = activity.activity;

  // Set edit mode
  state.editId = id;
  document.getElementById('cancelBtn').style.display = 'flex';
  document.getElementById('addBtn').innerHTML = '<i class="fas fa-save"></i> Update';
  
  // Scroll to form smoothly
  document.querySelector('.add-activity-box').scrollIntoView({ behavior: 'smooth' });
  
  showToast("Edit mode: Update your activity and click Update", "info");
}

function cancelEdit() {
  state.editId = null;
  clearForm();
  document.getElementById('cancelBtn').style.display = 'none';
  document.getElementById('addBtn').innerHTML = '<i class="fas fa-plus"></i> Add';
  showToast("Edit cancelled", "info");
}

// ==================== FILTER FUNCTIONS ====================
function applyFilter(type) {
  state.filters.type = type;
  document.getElementById('filterSelect').value = type;
  applyAllFilters();
}

function searchActivity(query) {
  state.filters.search = query.toLowerCase();
  applyAllFilters();
}

function filterMonth(month) {
  state.filters.month = month;
  applyAllFilters();
}

function filterYear(year) {
  state.filters.year = year;
  applyAllFilters();
}

function clearFilters() {
  state.filters = {
    type: 'all',
    search: '',
    month: '',
    year: ''
  };
  document.getElementById('filterSelect').value = 'all';
  document.getElementById('searchInput').value = '';
  document.getElementById('monthSelect').value = '';
  document.getElementById('yearSelect').value = '';
  applyAllFilters();
  showToast("All filters cleared", "info");
}

function applyAllFilters() {
  let filtered = [...state.activities];

  // Search filter
  if (state.filters.search) {
    filtered = filtered.filter(a => 
      a.activity.toLowerCase().includes(state.filters.search)
    );
  }

  // Month filter
  if (state.filters.month) {
    filtered = filtered.filter(a => {
      if (!a.date) return false;
      const month = a.date.split('-')[1];
      return month === state.filters.month;
    });
  }

  // Year filter
  if (state.filters.year) {
    filtered = filtered.filter(a => {
      if (!a.date) return false;
      const year = a.date.split('-')[0];
      return year === state.filters.year;
    });
  }

  // Type filter
  const today = new Date().toISOString().split('T')[0];
  switch (state.filters.type) {
    case 'today':
      filtered = filtered.filter(a => a.date === today);
      break;
    case 'upcoming':
      filtered = filtered.filter(a => a.date > today && a.status !== 'completed');
      break;
    case 'completed':
      filtered = filtered.filter(a => a.status === 'completed');
      break;
    case 'pending':
      filtered = filtered.filter(a => a.status === 'pending');
      break;
    case 'overdue':
      filtered = filtered.filter(a => a.date < today && a.status !== 'completed');
      break;
    default:
      break;
  }

  renderTable(filtered);
}

// ==================== RENDER FUNCTIONS ====================
function renderTable(activitiesToRender = null) {
  const tbody = document.getElementById('tableBody');
  const activities = activitiesToRender || state.activities;

  if (!activities || activities.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5">
          <div class="empty-state">
            <i class="fas fa-clipboard-list"></i>
            <h3>No activities found</h3>
            <p>Add your first activity to get started!</p>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = activities.map(activity => `
    <tr>
      <td>${formatDate(activity.date)}</td>
      <td>${escapeHtml(activity.time)}</td>
      <td>${escapeHtml(activity.activity)}</td>
      <td>
        <span class="status-badge ${activity.status === 'completed' ? 'status-done' : 'status-pending'}">
          ${activity.status === 'completed' ? '✓ Completed' : '⏳ Pending'}
        </span>
      </td>
      <td>
        <div class="action-buttons">
          <button class="action-btn toggle" onclick="toggleStatus('${activity._id}')" title="Toggle status">
            <i class="fas ${activity.status === 'completed' ? 'fa-undo' : 'fa-check'}"></i>
          </button>
          <button class="action-btn edit" onclick="editActivity('${activity._id}')" title="Edit">
            <i class="fas fa-edit"></i>
          </button>
          <button class="action-btn delete" onclick="deleteActivity('${activity._id}')" title="Delete">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      </td>
    </tr>
  `).join('');
}

function updateDashboard() {
  const total = state.activities.length;
  const completed = state.activities.filter(a => a.status === 'completed').length;
  const pending = total - completed;

  document.getElementById('total').textContent = total;
  document.getElementById('completed').textContent = completed;
  document.getElementById('pending').textContent = pending;
}

// ==================== UI HELPER FUNCTIONS ====================
function showMainApp() {
  document.getElementById('loginSection').style.display = 'none';
  document.getElementById('mainApp').style.display = 'block';
}

function showLogin() {
  document.getElementById('mainApp').style.display = 'none';
  document.getElementById('loginSection').style.display = 'flex';
  document.getElementById('loginForm').classList.add('active');
  document.getElementById('registerForm').classList.remove('active');
}

function showRegister() {
  document.getElementById('loginForm').classList.remove('active');
  document.getElementById('registerForm').classList.add('active');
}

function clearForm() {
  document.getElementById('date').value = '';
  document.getElementById('time').value = '';
  document.getElementById('activity').value = '';
}

function setDefaultDates() {
  const today = new Date().toISOString().split('T')[0];
  const dateInput = document.getElementById('date');
  if (dateInput && !dateInput.value) {
    dateInput.value = today;
  }
}

function formatDate(dateString) {
  if (!dateString) return '';
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
  } catch (e) {
    return dateString;
  }
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ==================== TOAST NOTIFICATIONS ====================
function showToast(msg, type = 'info') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  let icon = 'fa-info-circle';
  if (type === 'success') icon = 'fa-check-circle';
  if (type === 'error') icon = 'fa-exclamation-circle';
  if (type === 'warning') icon = 'fa-exclamation-triangle';
  
  toast.innerHTML = `
    <i class="fas ${icon}"></i>
    <span>${escapeHtml(msg)}</span>
  `;
  
  container.appendChild(toast);
  
  // Auto remove after 3 seconds
  setTimeout(() => {
    toast.style.animation = 'slideOut 0.3s ease forwards';
    setTimeout(() => {
      if (toast.parentNode) {
        toast.remove();
      }
    }, 300);
  }, 3000);
}

// ==================== MODAL FUNCTIONS ====================
let pendingConfirm = null;

function showConfirm(message, onConfirm) {
  const modal = document.getElementById('confirmModal');
  document.getElementById('confirmMessage').innerText = message;
  pendingConfirm = onConfirm;
  modal.classList.add('show');
}

function confirmAction() {
  if (pendingConfirm) {
    pendingConfirm();
    pendingConfirm = null;
  }
  closeModal();
}

function closeModal() {
  const modal = document.getElementById('confirmModal');
  modal.classList.remove('show');
}

// ==================== LOADING SPINNER ====================
function showLoading(show) {
  const spinner = document.getElementById('loadingSpinner');
  if (spinner) {
    spinner.style.display = show ? 'flex' : 'none';
  }
}

// ==================== EXPORT FUNCTIONS ====================
async function downloadExcel() {
  if (!state.activities.length) {
    showToast("No activities to export", "warning");
    return;
  }

  try {
    const worksheet = XLSX.utils.json_to_sheet(
      state.activities.map(a => ({
        Date: a.date,
        Time: a.time,
        Activity: a.activity,
        Status: a.status === 'completed' ? 'Completed' : 'Pending'
      }))
    );
    
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Activities");
    
    const filename = `activities_${new Date().toISOString().split('T')[0]}.xlsx`;
    XLSX.writeFile(workbook, filename);
    
    showToast("Excel file downloaded successfully", "success");
  } catch (err) {
    console.error("Excel export error:", err);
    showToast("Failed to export Excel", "error");
  }
}

// ==================== YEAR SELECT POPULATION ====================
function populateYearSelect() {
  const yearSelect = document.getElementById('yearSelect');
  if (!yearSelect) return;
  
  const currentYear = new Date().getFullYear();
  const years = [];
  
  // Add last 3 years, current year, and next 2 years
  for (let year = currentYear - 3; year <= currentYear + 2; year++) {
    years.push(year);
  }
  
  years.forEach(year => {
    const option = document.createElement('option');
    option.value = year;
    option.textContent = year;
    yearSelect.appendChild(option);
  });
}

// ==================== THEME FUNCTIONS ====================
function toggleTheme() {
  document.body.classList.toggle('dark-mode');
  const icon = document.querySelector('#themeToggle i');
  
  if (document.body.classList.contains('dark-mode')) {
    icon.classList.remove('fa-moon');
    icon.classList.add('fa-sun');
    localStorage.setItem('theme', 'dark');
  } else {
    icon.classList.remove('fa-sun');
    icon.classList.add('fa-moon');
    localStorage.setItem('theme', 'light');
  }
}

function loadTheme() {
  const savedTheme = localStorage.getItem('theme');
  if (savedTheme === 'dark') {
    document.body.classList.add('dark-mode');
    const icon = document.querySelector('#themeToggle i');
    if (icon) {
      icon.classList.remove('fa-moon');
      icon.classList.add('fa-sun');
    }
  }
}

// ==================== PASSWORD FUNCTIONS ====================
function togglePassword(inputId, element) {
  const input = document.getElementById(inputId);
  if (!input) return;
  
  if (input.type === 'password') {
    input.type = 'text';
    element.classList.remove('fa-eye');
    element.classList.add('fa-eye-slash');
  } else {
    input.type = 'password';
    element.classList.remove('fa-eye-slash');
    element.classList.add('fa-eye');
  }
}

function checkPasswordStrength() {
  const password = document.getElementById('regPassword').value;
  const strengthDiv = document.getElementById('passwordStrength');
  
  if (!strengthDiv) return;
  
  if (!password) {
    strengthDiv.className = 'password-strength';
    return;
  }
  
  let strength = 0;
  if (password.length >= 8) strength++;
  if (password.match(/[a-z]/) && password.match(/[A-Z]/)) strength++;
  if (password.match(/\d/)) strength++;
  if (password.match(/[^a-zA-Z\d]/)) strength++;
  
  strengthDiv.className = 'password-strength';
  
  if (strength <= 1) {
    strengthDiv.classList.add('weak');
  } else if (strength === 2) {
    strengthDiv.classList.add('medium');
  } else if (strength >= 3) {
    strengthDiv.classList.add('strong');
  }
}

// ==================== EVENT LISTENERS ====================
function setupEventListeners() {
  // Add activity on Enter key
  const activityInput = document.getElementById('activity');
  if (activityInput) {
    activityInput.addEventListener("keypress", e => {
      if (e.key === "Enter") {
        e.preventDefault();
        addActivity();
      }
    });
  }

  // Password strength checker
  const regPassword = document.getElementById('regPassword');
  if (regPassword) {
    regPassword.addEventListener('input', checkPasswordStrength);
  }

  // Load saved theme
  loadTheme();
}

// ==================== ADDITIONAL CSS FOR ANIMATIONS ====================
// Add slideOut animation to stylesheet
const style = document.createElement('style');
style.textContent = `
  @keyframes slideOut {
    from {
      transform: translateX(0);
      opacity: 1;
    }
    to {
      transform: translateX(100%);
      opacity: 0;
    }
  }
  
  .spinner-overlay {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 10000;
  }
  
  .spinner {
    border: 3px solid rgba(255, 255, 255, 0.3);
    border-radius: 50%;
    border-top: 3px solid var(--primary);
    width: 40px;
    height: 40px;
    animation: spin 1s linear infinite;
  }
  
  @keyframes spin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }
  
  .action-btn {
    width: 32px;
    height: 32px;
    border: none;
    border-radius: 6px;
    cursor: pointer;
    transition: all 0.3s ease;
    color: white;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  
  .action-btn.toggle {
    background: #10b981;
  }
  
  .action-btn.edit {
    background: #f59e0b;
  }
  
  .action-btn.delete {
    background: #ef4444;
  }
  
  .action-btn:hover {
    transform: translateY(-2px);
    filter: brightness(1.1);
  }
  
  .action-btn:active {
    transform: scale(0.95);
  }
  
  .password-strength {
    height: 4px;
    margin: -10px 0 15px;
    border-radius: 2px;
    transition: all 0.3s ease;
    background: var(--border-color);
  }
  
  .password-strength.weak {
    background: #ef4444;
    width: 33%;
  }
  
  .password-strength.medium {
    background: #f59e0b;
    width: 66%;
  }
  
  .password-strength.strong {
    background: #10b981;
    width: 100%;
  }
  
  .toast {
    background: var(--card-bg);
    color: var(--text-primary);
    padding: 12px 16px;
    border-radius: 10px;
    box-shadow: var(--shadow-lg);
    margin-bottom: 8px;
    animation: slideInUp 0.3s ease;
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 14px;
    pointer-events: auto;
    border-left: 4px solid transparent;
  }
  
  .toast.success {
    border-left-color: #10b981;
  }
  
  .toast.success i {
    color: #10b981;
  }
  
  .toast.error {
    border-left-color: #ef4444;
  }
  
  .toast.error i {
    color: #ef4444;
  }
  
  .toast.warning {
    border-left-color: #f59e0b;
  }
  
  .toast.warning i {
    color: #f59e0b;
  }
  
  .toast.info {
    border-left-color: var(--primary);
  }
  
  .toast.info i {
    color: var(--primary);
  }
  
  @keyframes slideInUp {
    from {
      transform: translateY(100%);
      opacity: 0;
    }
    to {
      transform: translateY(0);
      opacity: 1;
    }
  }
  
  .empty-state {
    text-align: center;
    padding: 40px 20px;
    color: var(--text-muted);
  }
  
  .empty-state i {
    font-size: 48px;
    margin-bottom: 15px;
    opacity: 0.5;
  }
  
  .empty-state h3 {
    font-size: 18px;
    margin-bottom: 8px;
    color: var(--text-secondary);
  }
  
  .empty-state p {
    font-size: 14px;
  }
  
  @media (max-width: 768px) {
    body {
      padding: 10px;
    }
    
    .dashboard {
      grid-template-columns: 1fr;
      gap: 10px;
    }
    
    .card {
      padding: 15px;
    }
    
    .filter-group {
      flex-direction: column;
    }
    
    .filter-select {
      width: 100%;
    }
    
    .button-group {
      flex-direction: column;
    }
    
    .action-buttons {
      justify-content: flex-start;
    }
  }
`;
document.head.appendChild(style);

// ==================== EXPOSE FUNCTIONS TO GLOBAL SCOPE ====================
window.login = login;
window.register = register;
window.logout = logout;
window.addActivity = addActivity;
window.deleteActivity = deleteActivity;
window.toggleStatus = toggleStatus;
window.editActivity = editActivity;
window.cancelEdit = cancelEdit;
window.applyFilter = applyFilter;
window.searchActivity = searchActivity;
window.filterMonth = filterMonth;
window.filterYear = filterYear;
window.clearFilters = clearFilters;
window.downloadExcel = downloadExcel;
window.toggleTheme = toggleTheme;
window.togglePassword = togglePassword;
window.showLogin = showLogin;
window.showRegister = showRegister;
window.confirmAction = confirmAction;
window.closeModal = closeModal;