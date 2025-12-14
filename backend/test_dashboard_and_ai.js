const API_URL = 'http://localhost:4000/api';
const EMAIL = `test_${Date.now()}@example.com`;
const PASSWORD = 'password123';

async function testFullFlow() {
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

        // 3. Add 4 activities
        console.log('\n➕ Adding 4 activities...');
        const activities = [
            { type: 'Car Travel', emission: 25.5, show_on_dashboard: true },
            { type: 'Electricity Usage', emission: 12.3, show_on_dashboard: true },
            { type: 'Food Consumption', emission: 8.7, show_on_dashboard: false },
            { type: 'Flight Travel', emission: 150.0, show_on_dashboard: true }
        ];

        for (const act of activities) {
            const addRes = await fetch(`${API_URL}/activities`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    type: act.type,
                    emission: act.emission,
                    date: new Date().toISOString().split('T')[0],
                    show_on_dashboard: act.show_on_dashboard
                })
            });
            const addData = await addRes.json();
            console.log(`  ✅ Added ${act.type} (ID: ${addData.id}, Dashboard: ${act.show_on_dashboard})`);
        }

        // 4. Get Dashboard Activities (should show 3 with show_on_dashboard=true)
        console.log('\n📌 Fetching Dashboard Activities (/api/activities/recent)...');
        const recentRes = await fetch(`${API_URL}/activities/recent`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        const recent = await recentRes.json();
        console.log(`✅ Dashboard Count: ${recent.length} (should be 3)`);
        recent.forEach(a => console.log(`  - ${a.type}: ${a.carbon_emission}kg`));

        // 5. Get AI Recommendation (based on last 4 activities)
        console.log('\n🤖 Fetching AI Recommendation (/api/recommendations)...');
        const recRes = await fetch(`${API_URL}/recommendations`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        const recData = await recRes.json();
        console.log(`✅ Recommendation: "${recData[0].suggestion}"`);

    } catch (err) {
        console.error('❌ Error:', err.message);
    }
}

testFullFlow();
