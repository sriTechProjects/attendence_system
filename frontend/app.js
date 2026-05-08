const API_URL = window.location.origin.includes('127.0.0.1') || window.location.origin.includes('localhost') || window.location.protocol === 'file:' 
    ? 'http://127.0.0.1:8000' 
    : window.location.origin;
let chartInstance = null;
let monthlyChartInstance = null;
let reasonsChartInstance = null;

function switchTab(tab) {
    document.getElementById('login-form').style.display = tab === 'login' ? 'block' : 'none';
    document.getElementById('register-form').style.display = tab === 'register' ? 'block' : 'none';
    document.getElementById('tab-login').classList.toggle('active', tab === 'login');
    document.getElementById('tab-register').classList.toggle('active', tab === 'register');
    document.getElementById('auth-message').textContent = '';
}

function switchDashboardTab(tabId) {
    document.querySelectorAll('.section').forEach(sec => sec.classList.remove('active'));
    const targetSection = document.getElementById(`section-${tabId}`);
    if(targetSection) targetSection.classList.add('active');
    
    const navItems = document.querySelectorAll('.sidebar .nav-item');
    navItems.forEach(nav => nav.classList.remove('active'));
    
    Array.from(navItems).forEach(nav => {
        if(nav.textContent.toLowerCase().includes(tabId)) {
            nav.classList.add('active');
        }
    });

    if (tabId === 'dashboard' && chartInstance) {
        chartInstance.resize();
    } else if (tabId === 'analytics') {
        if (monthlyChartInstance) monthlyChartInstance.resize();
        if (reasonsChartInstance) reasonsChartInstance.resize();
    }
}

function showMessage(msg, type) {
    const msgEl = document.getElementById('auth-message');
    msgEl.textContent = msg;
    msgEl.className = `message ${type}`;
}

document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    
    try {
        const formData = new URLSearchParams();
        formData.append('username', email);
        formData.append('password', password);
        
        const res = await fetch(`${API_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: formData
        });
        
        const data = await res.json();
        
        if (res.ok) {
            localStorage.setItem('token', data.access_token);
            showMessage('Login successful!', 'success');
            setTimeout(loadDashboard, 500);
        } else {
            showMessage(data.detail || 'Login failed', 'error');
        }
    } catch (err) {
        showMessage('Network error: Unable to reach the server. Please ensure the backend is running.', 'error');
        console.error('Login error:', err);
    }
});

document.getElementById('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('reg-name').value;
    const email = document.getElementById('reg-email').value;
    const password = document.getElementById('reg-password').value;
    const role = document.getElementById('reg-role').value;
    
    try {
        const res = await fetch(`${API_URL}/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, password, role })
        });
        
        const data = await res.json();
        
        if (res.ok) {
            showMessage('Registration successful! Please login.', 'success');
            setTimeout(() => switchTab('login'), 1500);
        } else {
            showMessage(data.detail || 'Registration failed', 'error');
        }
    } catch (err) {
        showMessage('Network error', 'error');
    }
});

async function loadDashboard() {
    const token = localStorage.getItem('token');
    if (!token) return;
    
    try {
        const res = await fetch(`${API_URL}/users/me`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (res.ok) {
            const user = await res.json();
            document.getElementById('auth-container').style.display = 'none';
            document.getElementById('dashboard-container').style.display = 'flex';
            document.getElementById('welcome-message').textContent = `Welcome back, ${user.name.split(' ')[0]} 👋`;
            document.getElementById('user-role-display').textContent = `Role: ${user.role.toUpperCase()}`;
            
            document.getElementById('settings-name').value = user.name;
            document.getElementById('settings-email').value = user.email;
            
            if(user.role === 'student') {
                document.getElementById('card-total-students').style.display = 'none';
                document.getElementById('card-total-teachers').style.display = 'none';
                document.getElementById('gps-attendance-panel').style.display = 'block';
                document.getElementById('btn-download-report').style.display = 'none';
            } else {
                document.getElementById('card-total-students').style.display = 'flex';
                document.getElementById('card-total-teachers').style.display = 'flex';
                document.getElementById('gps-attendance-panel').style.display = 'none';
                document.getElementById('btn-download-report').style.display = 'block';
            }
            
            fetchAnalytics(token);
        } else {
            logout();
        }
    } catch (err) {
        console.error(err);
    }
}

async function fetchAnalytics(token) {
    try {
        const res = await fetch(`${API_URL}/dashboard/analytics`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
            const data = await res.json();
            
            document.getElementById('stat-students').textContent = data.stats.total_students;
            document.getElementById('stat-teachers').textContent = data.stats.total_teachers;
            document.getElementById('stat-attendance').textContent = data.stats.overall_attendance + '%';
            
            const activityList = document.getElementById('activity-list');
            const fullActivityList = document.getElementById('full-activity-list');
            
            activityList.innerHTML = '';
            fullActivityList.innerHTML = '';
            
            data.recent_activity.forEach((item, index) => {
                const badge = `<span class="badge ${item.status}">${item.status}</span>`;
                
                if (index < 5) {
                    activityList.innerHTML += `
                        <div class="activity-item">
                            <div>
                                <div class="name">${item.student_name}</div>
                                <div class="subject">${item.subject} • ${item.date}</div>
                            </div>
                            ${badge}
                        </div>
                    `;
                }
                
                fullActivityList.innerHTML += `
                    <tr>
                        <td style="font-weight: 600;">${item.student_name}</td>
                        <td>${item.subject}</td>
                        <td>${item.date}</td>
                        <td>${badge}</td>
                    </tr>
                `;
            });
            
            renderChart(data.chart_data);
        }
        
        const subRes = await fetch(`${API_URL}/dashboard/subject-analytics`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if(subRes.ok) {
            const subData = await subRes.json();
            const subGrid = document.getElementById('subject-stats-grid');
            subGrid.innerHTML = '';
            subData.forEach(s => {
                const color = s.percentage < 75 ? 'var(--error-color)' : 'var(--success-color)';
                subGrid.innerHTML += `
                    <div class="stat-card glass" style="border-top: 4px solid ${color}">
                        <h3>${s.subject}</h3>
                        <div class="value" style="font-size: 2.2rem;">${s.percentage}%</div>
                    </div>
                `;
            });
        }
        
        renderAdvancedCharts();
    } catch (err) {
        console.error("Error fetching analytics", err);
    }
}

function renderAdvancedCharts() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const textColor = isDark ? '#f8fafc' : '#111827';
    const gridColor = isDark ? 'rgba(148, 163, 184, 0.1)' : 'rgba(75, 85, 99, 0.1)';

    const ctxMonthly = document.getElementById('monthlyChart').getContext('2d');
    if (monthlyChartInstance) monthlyChartInstance.destroy();
    monthlyChartInstance = new Chart(ctxMonthly, {
        type: 'bar',
        data: {
            labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
            datasets: [{
                label: 'Avg Attendance %',
                data: [82, 85, 88, 81, 90, 92],
                backgroundColor: 'rgba(99, 102, 241, 0.6)',
                borderColor: '#6366f1',
                borderWidth: 1,
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { labels: { color: textColor } } },
            scales: {
                y: { grid: { color: gridColor }, ticks: { color: textColor } },
                x: { grid: { color: gridColor }, ticks: { color: textColor } }
            }
        }
    });

    const ctxReasons = document.getElementById('reasonsChart').getContext('2d');
    if (reasonsChartInstance) reasonsChartInstance.destroy();
    reasonsChartInstance = new Chart(ctxReasons, {
        type: 'doughnut',
        data: {
            labels: ['Medical', 'Transport', 'Family', 'Unexcused'],
            datasets: [{
                data: [4500, 2500, 2000, 1000],
                backgroundColor: ['#3b82f6', '#8b5cf6', '#10b981', '#ef4444'],
                borderWidth: 0,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { position: 'right', labels: { color: textColor } } }
        }
    });
}

function renderChart(chartData) {
    const ctx = document.getElementById('attendanceChart').getContext('2d');
    
    if (chartInstance) {
        chartInstance.destroy();
    }
    
    chartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: chartData.labels,
            datasets: [
                {
                    label: 'Present / Late',
                    data: chartData.present,
                    borderColor: '#10b981',
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4
                },
                {
                    label: 'Absent',
                    data: chartData.absent,
                    borderColor: '#ef4444',
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: { color: document.documentElement.getAttribute('data-theme') === 'dark' ? '#f8fafc' : '#111827' }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: { color: 'rgba(148, 163, 184, 0.1)' },
                    ticks: { color: document.documentElement.getAttribute('data-theme') === 'dark' ? '#94a3b8' : '#4b5563' }
                },
                x: {
                    grid: { color: 'rgba(148, 163, 184, 0.1)' },
                    ticks: { color: document.documentElement.getAttribute('data-theme') === 'dark' ? '#94a3b8' : '#4b5563' }
                }
            }
        }
    });
}

function logout() {
    localStorage.removeItem('token');
    document.getElementById('auth-container').style.display = 'flex';
    document.getElementById('dashboard-container').style.display = 'none';
    document.getElementById('login-form').reset();
    document.getElementById('register-form').reset();
}

function toggleTheme() {
    const html = document.documentElement;
    const currentTheme = html.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    html.setAttribute('data-theme', newTheme);
    
    if(chartInstance) {
        chartInstance.options.plugins.legend.labels.color = newTheme === 'dark' ? '#f8fafc' : '#111827';
        chartInstance.options.scales.x.ticks.color = newTheme === 'dark' ? '#94a3b8' : '#4b5563';
        chartInstance.options.scales.y.ticks.color = newTheme === 'dark' ? '#94a3b8' : '#4b5563';
        chartInstance.update();
    }
    if(monthlyChartInstance) {
        const textColor = newTheme === 'dark' ? '#f8fafc' : '#111827';
        monthlyChartInstance.options.plugins.legend.labels.color = textColor;
        monthlyChartInstance.options.scales.x.ticks.color = newTheme === 'dark' ? '#94a3b8' : '#4b5563';
        monthlyChartInstance.options.scales.y.ticks.color = newTheme === 'dark' ? '#94a3b8' : '#4b5563';
        monthlyChartInstance.update();
    }
    if(reasonsChartInstance) {
        const textColor = newTheme === 'dark' ? '#f8fafc' : '#111827';
        reasonsChartInstance.options.plugins.legend.labels.color = textColor;
        reasonsChartInstance.update();
    }
}

async function markGPSAttendance() {
    const statusDiv = document.getElementById('gps-status');
    const subject = document.getElementById('gps-subject').value;
    const token = localStorage.getItem('token');
    
    if (!navigator.geolocation) {
        statusDiv.innerHTML = '<span style="color:var(--error-color)">Geolocation is not supported by your browser</span>';
        return;
    }
    
    statusDiv.innerHTML = '<span style="color:var(--primary-color)">Locating your device via GPS... 📡</span>';
    
    navigator.geolocation.getCurrentPosition(async (position) => {
        try {
            const res = await fetch(`${API_URL}/attendance/mark`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    subject: subject,
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude
                })
            });
            const data = await res.json();
            if(res.ok) {
                statusDiv.innerHTML = `<span style="color:var(--success-color)">✅ ${data.message}</span>`;
                setTimeout(() => loadDashboard(), 1000);
            } else {
                statusDiv.innerHTML = `<span style="color:var(--error-color)">❌ ${data.detail}</span>`;
            }
        } catch (err) {
            statusDiv.innerHTML = `<span style="color:var(--error-color)">❌ Network error syncing to cloud</span>`;
        }
    }, () => {
        statusDiv.innerHTML = '<span style="color:var(--error-color)">❌ GPS permission denied. Unable to mark attendance securely.</span>';
    });
}

async function downloadCSVReport() {
    const token = localStorage.getItem('token');
    try {
        const res = await fetch(`${API_URL}/attendance/report`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if(res.ok) {
            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'attendance_report.csv';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        } else {
            alert("Error downloading report.");
        }
    } catch(err) {
        alert("Network error.");
    }
}

function toggleChat() {
    const chat = document.getElementById('chat-window');
    chat.style.display = chat.style.display === 'flex' ? 'none' : 'flex';
}

async function sendChatMessage(e) {
    e.preventDefault();
    const input = document.getElementById('chat-input-text');
    const msg = input.value.trim();
    if(!msg) return;
    
    const messagesDiv = document.getElementById('chat-messages');
    messagesDiv.innerHTML += `<div class="chat-msg user">${msg}</div>`;
    input.value = '';
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
    
    const token = localStorage.getItem('token');
    try {
        const res = await fetch(`${API_URL}/chat`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ message: msg })
        });
        if(res.ok) {
            const data = await res.json();
            messagesDiv.innerHTML += `<div class="chat-msg bot">${data.reply}</div>`;
            messagesDiv.scrollTop = messagesDiv.scrollHeight;
        }
    } catch (err) {
        messagesDiv.innerHTML += `<div class="chat-msg bot" style="color:var(--error-color)">Cloud disconnected.</div>`;
    }
}

window.onload = loadDashboard;
