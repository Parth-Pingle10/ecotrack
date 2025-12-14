import fetch from 'node-fetch';

const BASE_URL = 'http://localhost:4000/api';
const TEST_USER = {
    name: 'Test User',
    email: `test_${Date.now()}@example.com`,
    password: 'password123'
};

async function testAuth() {
    console.log('--- Testing Auth Flow ---');
    console.log('User:', TEST_USER);

    // 1. Register
    console.log('\n1. Registering...');
    const regRes = await fetch(`${BASE_URL}/users/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(TEST_USER)
    });
    const regData = await regRes.json();
    console.log('Status:', regRes.status);
    console.log('Response:', regData);

    if (regRes.status !== 201) {
        console.error('Registration failed!');
        return;
    }

    // 2. Login
    console.log('\n2. Logging in...');
    const loginRes = await fetch(`${BASE_URL}/users/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            email: TEST_USER.email,
            password: TEST_USER.password
        })
    });
    const loginData = await loginRes.json();
    console.log('Status:', loginRes.status);
    console.log('Response:', loginData);

    if (loginRes.status === 200 && loginData.token) {
        console.log('\n✅ Login SUCCESS!');
    } else {
        console.error('\n❌ Login FAILED!');
    }
}

testAuth();
