const axios = require('axios');

const API_URL = 'http://localhost:4000/api';
const EMAIL = 'Parth@gmail.com'; // Assuming this is the user
const PASSWORD = 'password123';

async function testActivities() {
    try {
        // 1. Login
        console.log('🔑 Logging in...');
        const loginRes = await axios.post(`${API_URL}/login`, {
            email: EMAIL,
            password: PASSWORD
        });
        const token = loginRes.data.token;
        console.log('✅ Login successful. Token obtained.');

        // 2. Fetch All Activities
        console.log('\n📂 Fetching ALL activities (/api/activities)...');
        const allRes = await axios.get(`${API_URL}/activities`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        console.log(`✅ Found ${allRes.data.length} activities.`);
        if (allRes.data.length > 0) {
            console.log('Sample:', allRes.data[0]);
        }

        // 3. Fetch Recent (Dashboard) Activities
        console.log('\n📌 Fetching RECENT activities (/api/activities/recent)...');
        const recentRes = await axios.get(`${API_URL}/activities/recent`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        console.log(`✅ Found ${recentRes.data.length} recent activities.`);
        if (recentRes.data.length > 0) {
            console.log('Sample:', recentRes.data[0]);
        } else {
            console.log('⚠️ No activities found for dashboard (show_on_dashboard=1).');
        }

    } catch (err) {
        console.error('❌ Error:', err.response ? err.response.data : err.message);
    }
}

testActivities();
