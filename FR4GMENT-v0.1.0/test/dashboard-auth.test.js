import test from 'node:test';
import assert from 'node:assert/strict';
import { createDashboardAuth } from '../src/dashboard-auth.js';

test('authorization is blocked in a cloud environment', async () => {
    const auth = createDashboardAuth({
        cloud: true,
        addLog() {},
        botBusy: () => false,
        makeTwitch() { throw new Error('Must not contact Twitch'); }
    });
    const result = await auth.start();
    assert.equal(result.success, false);
    assert.equal(auth.status().phase, 'local-only');
});

test('a running bot prevents replacing its authorization', async () => {
    const auth = createDashboardAuth({
        cloud: false,
        addLog() {},
        botBusy: () => true
    });
    assert.equal((await auth.start()).success, false);
});

test('only the device code and URL enter the frontend state', async () => {
    let grant;
    let storedConfig;
    const auth = createDashboardAuth({
        cloud: false,
        addLog() {},
        botBusy: () => false,
        readConfig: async () => ({ clientId: '0123456789abc' }),
        saveConfig: async config => { storedConfig = config; },
        makeTwitch: () => ({
            authorize: async ({ onDevice }) => {
                onDevice({
                    verification_uri: 'https://www.twitch.tv/activate',
                    user_code: 'ABCDE',
                    expires_in: 600,
                    device_code: 'do-not-expose'
                });
                await new Promise(resolve => { grant = resolve; });
            },
            validate: async () => ({ login: 'testuser' })
        })
    });
    const result = await auth.start();
    assert.equal(result.success, true);
    assert.equal(auth.status().phase, 'pending');
    assert.equal(auth.status().userCode, 'ABCDE');
    assert.equal('device_code' in auth.status(), false);
    assert.equal((await auth.start()).success, false);
    grant();
    for (let i=0; i<100 && auth.busy(); i++) {
        await new Promise(resolve => setTimeout(resolve, 10));
    }
    assert.deepEqual(auth.status(), { phase: 'authorized', login: 'testuser' });
    assert.ok(storedConfig.clientId);
});
