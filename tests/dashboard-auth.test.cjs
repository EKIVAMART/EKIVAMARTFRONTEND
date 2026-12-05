const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');
const axios = require('axios');
const ts = require('typescript');

function setup(initialTokens, respond) {
  const requests = [];
  const storage = new Map(Object.entries(initialTokens));
  const localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  };
  const root = resolve(__dirname, '..');
  const modules = new Map();
  const transport = axios.create({
    adapter: async (config) => {
      const request = {
        method: config.method,
        url: config.url,
        authorization: config.headers.get('Authorization'),
        body: config.data ? JSON.parse(config.data) : undefined,
      };
      requests.push(request);
      const { status = 200, data = {} } = await respond(request);
      const response = { config, status, data, headers: {} };
      if (status >= 400) throw new axios.AxiosError('Request failed', undefined, config, undefined, response);
      return response;
    },
  });

  function load(file) {
    if (modules.has(file)) return modules.get(file).exports;
    const module = { exports: {} };
    modules.set(file, module);
    const source = ts.transpileModule(readFileSync(resolve(root, `${file}.ts`), 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
    }).outputText;
    vm.runInNewContext(source, {
      module,
      exports: module.exports,
      process: { env: { NEXT_PUBLIC_API_URL: 'https://api.example.test' } },
      window: {},
      localStorage,
      URL,
      URLSearchParams,
      require(name) {
        if (name === 'axios') {
          return {
            create: (config) => axios.create({ ...config, adapter: transport.defaults.adapter }),
            post: transport.post,
          };
        }
        if (name.startsWith('@/')) return load(name.slice(2));
        if (name.startsWith('./')) return load(`lib/${name.slice(2)}`);
        return require(name);
      },
    });
    return module.exports;
  }

  const auth = load('lib/features/auth/authSlice');
  let state = auth.default(undefined, { type: '@@init' });
  load('lib/axios').injectStore({
    getState: () => ({ auth: state }),
    dispatch: (action) => { state = auth.default(state, action); },
  });

  return {
    requests,
    http: load('lib/axios').default,
    authApi: load('lib/api').authApi,
    ambassadorApi: load('lib/api-ambassador').ambassadorApi,
    adminVendorApi: load('lib/api-vendor').adminVendorApi,
  };
}

const refreshed = { accessToken: 'new-access', refreshToken: 'new-refresh', sessionId: 'new-session' };

test('the vendor list sends only the access token to the protected endpoint', async () => {
  const { adminVendorApi, requests } = setup(
    { accessToken: 'existing-access', refreshToken: 'existing-refresh' },
    () => ({})
  );
  await adminVendorApi.listVendors({ status: 'approved', limit: 200 });
  assert.deepEqual(requests, [{
    method: 'get',
    url: '/admin/vendors?status=approved&limit=200',
    authorization: 'Bearer existing-access',
    body: undefined,
  }]);
});

test('vendor requests share refresh when only a refresh token is available', async () => {
  const { adminVendorApi, requests } = setup({ refreshToken: 'existing-refresh' }, ({ url }) =>
    url.endsWith('/auth/refresh') ? { data: { data: refreshed } } : {}
  );
  await Promise.all([adminVendorApi.listVendors(), adminVendorApi.listVendors()]);
  assert.equal(requests.filter(({ url }) => url.endsWith('/auth/refresh')).length, 1);
  assert.equal(requests.filter(({ authorization }) => authorization === 'Bearer new-access').length, 2);
});

test('the vendor list stays local when the session has no tokens', async () => {
  const { adminVendorApi, requests } = setup({}, () => ({}));
  await assert.rejects(adminVendorApi.listVendors(), /session has expired/);
  assert.deepEqual(requests, []);
});

test('logout supplies the caller’s refresh token for an expired bearer', async () => {
  const { authApi, requests } = setup(
    { accessToken: 'expired-access', refreshToken: 'existing-refresh', authSessionId: 'old-session' },
    () => ({})
  );
  await authApi.logoutCurrentSession();
  assert.deepEqual(requests, [{
    method: 'post',
    url: '/auth/logout',
    authorization: 'Bearer expired-access',
    body: { refreshToken: 'existing-refresh' },
  }]);
});

test('logout with only a bearer lets the server identify the current session', async () => {
  const { authApi, requests } = setup({ accessToken: 'existing-access' }, () => ({}));
  await authApi.logoutCurrentSession();
  assert.deepEqual(requests, [{
    method: 'post',
    url: '/auth/logout',
    authorization: 'Bearer existing-access',
    body: {},
  }]);
});

test('logout with only a refresh token can sign out without rotating it', async () => {
  const { authApi, requests } = setup({ refreshToken: 'existing-refresh' }, () => ({}));
  await authApi.logoutCurrentSession();
  assert.deepEqual(requests, [{
    method: 'post',
    url: '/auth/logout',
    authorization: undefined,
    body: { refreshToken: 'existing-refresh' },
  }]);
});

test('logout uses the new tokens when a refresh is already underway', async () => {
  let notifyRefresh;
  let finishRefresh;
  const started = new Promise((resolve) => { notifyRefresh = resolve; });
  const finish = new Promise((resolve) => { finishRefresh = resolve; });
  const { adminVendorApi, authApi, requests } = setup(
    { refreshToken: 'existing-refresh' },
    async ({ url }) => {
      if (!url.endsWith('/auth/refresh')) return {};
      notifyRefresh();
      await finish;
      return { data: { data: refreshed } };
    }
  );
  const vendorRequest = adminVendorApi.listVendors();
  await started;
  const logoutRequest = authApi.logoutCurrentSession();
  finishRefresh();
  await Promise.all([vendorRequest, logoutRequest]);
  assert.deepEqual(requests.find(({ url }) => url === '/auth/logout'), {
    method: 'post',
    url: '/auth/logout',
    authorization: 'Bearer new-access',
    body: { refreshToken: 'new-refresh' },
  });
});

test('a missing ambassador endpoint is distinct from an account without an application', async () => {
  const tokens = { accessToken: 'existing-access', refreshToken: 'existing-refresh' };
  const missing = setup(tokens, () => ({
    status: 404,
    data: { message: 'Route GET /api/v1/ambassadors/applications/me not found' },
  }));
  await assert.rejects(missing.ambassadorApi.application(), {
    statusCode: 404,
    path: '/ambassadors/applications/me',
    message: 'Ambassador applications are temporarily unavailable.',
  });

  const empty = setup(tokens, () => ({ data: { success: true, data: null } }));
  assert.equal(await empty.ambassadorApi.application(), null);
});

test('direct API consumers receive a friendly message while retaining the HTTP status', async () => {
  const { http } = setup({}, () => ({
    status: 503,
    data: { message: 'relation "referral_tiers" does not exist' },
  }));
  await assert.rejects(http.get('/referrals/program'), (error) => {
    const message = 'This service is temporarily unavailable. Please try again later.';
    return error.message === message
      && error.response.status === 503
      && error.response.data.message === message;
  });
});
