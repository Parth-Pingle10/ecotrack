const API_URL = 'http://localhost:4000/api';
const EMAIL = `test_${Date.now()}@example.com`;
const PASSWORD = 'password123';

async function check() {
    try {
        // 1. Register
        console.log(`📝 Registering ${EMAIL}...`);
        const regRes = await fetch(`${API_URL}/users/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'Test User', email: EMAIL, password: PASSWORD })
        });
        if (!regRes.ok) throw new Error(`Register failed: ${regRes.status}`);
        console.log('✅ Registered.');

        // 2. Login
        console.log('🔑 Logging in...');
        const loginRes = await fetch(`${API_URL}/users/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: EMAIL, password: PASSWORD })
        });
        if (!loginRes.ok) throw new Error(`Login failed: ${loginRes.status}`);
        const loginData = await loginRes.json();
        const token = loginData.token;
        console.log('✅ Login successful.');

        // 3. Add Activity (Dashboard = true)
        console.log('\n➕ Adding Activity (show_on_dashboard=true)...');
        const addRes = await fetch(`${API_URL}/activities`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                type: 'Car Travel',
                emission: 15.5,
                date: new Date().toISOString().split('T')[0],
                show_on_dashboard: true
            })
        });
        const addData = await addRes.json();
        console.log(`✅ Added ID: ${addData.id}`);

        // 4. Get Activities
        console.log('\n📂 Fetching /api/activities...');
        const actsRes = await fetch(`${API_URL}/activities`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        const acts = await actsRes.json();
        console.log(`✅ Count: ${acts.length}`);
        if (acts.length > 0) console.log('First:', acts[0]);

        // 5. Get Recent
        console.log('\n📌 Fetching /api/activities/recent...');
        const recentRes = await fetch(`${API_URL}/activities/recent`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        const recent = await recentRes.json();
        console.log(`✅ Count: ${recent.length}`);
        if (recent.length > 0) console.log('First:', recent[0]);

    } catch (err) {
        console.error('❌ Error:', err.message);
    }
}

check();
