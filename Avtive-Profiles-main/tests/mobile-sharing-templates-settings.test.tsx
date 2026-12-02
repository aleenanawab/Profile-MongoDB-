import assert from 'node:assert';
import { NextRequest } from 'next/server';

process.env.NODE_ENV = 'development';
process.env.MONGODB_URI = 'mongodb://localhost:27017/avtive_phase4_updates_test';
process.env.SESSION_SECRET = 'avtive-super-secret-key-prod-2026-secure-session-auth';

const collections: Record<string, any[]> = {
  users: [],
  profiles: [],
  companies: [],
  company_members: [],
  connections: [],
  sessions: [],
  share_links: [],
  share_events: [],
  share_templates: [],
  share_recipients: [],
  contact_tags: [],
};

function clone<T>(v: T): T {
  return v === undefined ? (undefined as any) : JSON.parse(JSON.stringify(v));
}

function getNested(obj: any, path: string): any {
  return path.split('.').reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), obj);
}

function setNested(obj: any, path: string, val: any) {
  const parts = path.split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!cur[parts[i]] || typeof cur[parts[i]] !== 'object') cur[parts[i]] = {};
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = val;
}

function matchesFilter(doc: any, filter: any): boolean {
  if (!filter || Object.keys(filter).length === 0) return true;
  for (const [k, v] of Object.entries(filter)) {
    if (k === '$or' && Array.isArray(v)) {
      if (!v.some((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }
    if (k === '$and' && Array.isArray(v)) {
      if (!v.every((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }
    const docVal = getNested(doc, k);
    if (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date)) {
      const ops = v as Record<string, any>;
      if ('$ne' in ops && (docVal === ops.$ne || String(docVal) === String(ops.$ne))) return false;
      if ('$in' in ops && Array.isArray(ops.$in) && !ops.$in.some((item) => item === docVal || String(item) === String(docVal))) return false;
      continue;
    }
    if (docVal !== v && String(docVal) !== String(v)) return false;
  }
  return true;
}

function createFakeCollection(name: string) {
  if (!collections[name]) collections[name] = [];
  return {
    findOne: async (filter: any) => {
      const found = collections[name].find((d) => matchesFilter(d, filter));
      return found ? clone(found) : null;
    },
    find: (filter: any) => {
      const docs = collections[name].filter((d) => matchesFilter(d, filter)).map(clone);
      return {
        sort: () => ({ toArray: async () => docs, limit: () => ({ toArray: async () => docs }) }),
        limit: () => ({ toArray: async () => docs }),
        toArray: async () => docs,
      };
    },
    insertOne: async (doc: any) => {
      const copy = clone(doc);
      if (!copy._id) copy._id = copy.id || `id-${Date.now()}-${Math.random()}`;
      if (!copy.id) copy.id = String(copy._id);
      collections[name].push(copy);
      return { acknowledged: true, insertedId: copy._id };
    },
    updateOne: async (filter: any, update: any) => {
      const doc = collections[name].find((d) => matchesFilter(d, filter));
      if (!doc) return { acknowledged: true, matchedCount: 0, modifiedCount: 0 };
      if (update.$set) {
        for (const [p, val] of Object.entries(update.$set)) setNested(doc, p, clone(val));
      }
      if (update.$unset) {
        for (const p of Object.keys(update.$unset)) delete doc[p];
      }
      return { acknowledged: true, matchedCount: 1, modifiedCount: 1 };
    },
    findOneAndUpdate: async (filter: any, update: any) => {
      const doc = collections[name].find((d) => matchesFilter(d, filter));
      if (!doc) return null;
      if (update.$set) {
        for (const [p, val] of Object.entries(update.$set)) setNested(doc, p, clone(val));
      }
      if (update.$unset) {
        for (const p of Object.keys(update.$unset)) delete doc[p];
      }
      return clone(doc);
    },
    deleteOne: async (filter: any) => {
      const idx = collections[name].findIndex((d) => matchesFilter(d, filter));
      if (idx >= 0) {
        collections[name].splice(idx, 1);
        return { acknowledged: true, deletedCount: 1 };
      }
      return { acknowledged: true, deletedCount: 0 };
    },
    indexes: async () => [],
    createIndex: async () => 'idx',
  };
}

const fakeDb: any = { collection: (name: string) => createFakeCollection(name) };
const fakeClient: any = { db: () => fakeDb, connect: async () => fakeClient };
(global as any)._mongoClientPromise = Promise.resolve(fakeClient);

const nextHeaders = require('next/headers');
const nextNavigation = require('next/navigation');
const { createSessionToken } = require('../src/lib/auth');

nextNavigation.useRouter = () => ({
  push: () => {},
  replace: () => {},
  prefetch: () => {},
  back: () => {},
  forward: () => {},
  refresh: () => {},
});
nextNavigation.usePathname = () => '/profile/elena-updates';
nextNavigation.useSearchParams = () => new URLSearchParams();

const OWNER_USER = {
  id: 'usr-updates-owner',
  name: 'Elena Vance',
  email: 'elena@avtive.test',
  role: 'individual' as const,
  onboardingCompleted: true,
};

nextHeaders.cookies = async () => ({
  get: (name: string) => {
    if (name === 'avtive_session') {
      return { name, value: createSessionToken(OWNER_USER) };
    }
    return undefined;
  },
  set: () => {},
});

import { ProfileData } from '../src/types/profile';
import { PUT as updateProfilePUT } from '../src/app/api/profile/update/route';
import { GET as templatesGET, POST as templatesPOST } from '../src/app/api/share/templates/route';
import {
  PATCH as templatePATCH,
  POST as templateDuplicatePOST,
  DELETE as templateDELETE,
} from '../src/app/api/share/templates/[id]/route';
import { GET as recipientsGET } from '../src/app/api/share/recipients/route';
import { GET as shareLinksGET, POST as shareLinksPOST } from '../src/app/api/share/links/route';

const BASE_PROFILE: ProfileData = {
  id: 'prof-updates-1',
  userId: OWNER_USER.id,
  name: 'Elena Vance',
  slug: 'elena-updates',
  username: 'elena-updates',
  type: 'individual',
  theme: 'editorial',
  headline: 'Product Architect',
  designation: 'Principal Architect',
  company: 'Monolith Labs',
  location: 'Zurich, Switzerland',
  bio: 'Building digital identity cards.',
  about: 'Focused on high-trust digital identity systems.',
  email: 'elena@avtive.test',
  phone: '+41 44 555 0100',
  avatar: 'https://res.cloudinary.com/demo/image/upload/v1/sample.jpg',
  skills: [{ name: 'Systems Design', category: 'Engineering', level: 'Expert' }],
  services: ['Architecture Advisory'],
  experiences: [
    {
      id: 'exp-u1',
      role: 'Lead Architect',
      company: 'Monolith Labs',
      period: '2022 - Present',
    },
  ],
  customFields: [
    {
      id: 'cf-portfolio',
      label: 'Design Portfolio',
      value: 'https://elena.design',
      type: 'link',
      visible: true,
      privacy: 'normal',
    },
    {
      id: 'cf-private-residence',
      label: 'Private Residence',
      value: 'Apt 9B Zurich',
      type: 'text',
      visible: true,
      privacy: 'private',
    },
    {
      id: 'cf-iban-never',
      label: 'Bank IBAN',
      value: 'CH9300762011623852957',
      type: 'text',
      visible: true,
      privacy: 'never_share',
    },
  ],
  fieldPrivacy: {
    'custom-field-cf-portfolio': 'normal',
    'custom-field-cf-private-residence': 'private',
    'custom-field-cf-iban-never': 'never_share',
  },
  profileVisibility: 'public',
  backgroundType: 'default',
  sectionOrder: ['personalDetails', 'contactInfo', 'experience', 'skills', 'services'],
  sectionVisibility: {
    personalDetails: true,
    contactInfo: true,
    experience: true,
    skills: true,
    services: false,
  },
};

function setupDomAndFetch() {
  const { JSDOM } = require('jsdom');
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
    url: 'http://localhost:3000/profile/elena-updates',
    pretendToBeVisual: true,
  });

  const g = global as any;
  const saved = {
    window: g.window,
    self: g.self,
    document: g.document,
    navigator: g.navigator,
    HTMLElement: g.HTMLElement,
    Event: g.Event,
    CustomEvent: g.CustomEvent,
    MutationObserver: g.MutationObserver,
    ResizeObserver: g.ResizeObserver,
    localStorage: g.localStorage,
    fetch: g.fetch,
    IS_REACT_ACT_ENVIRONMENT: g.IS_REACT_ACT_ENVIRONMENT,
  };

  g.window = dom.window;
  g.self = dom.window;
  g.document = dom.window.document;
  Object.defineProperty(dom.window.navigator, 'clipboard', {
    value: { writeText: async () => {} },
    configurable: true,
    writable: true,
  });
  Object.defineProperty(g, 'navigator', {
    value: dom.window.navigator,
    configurable: true,
    writable: true,
  });
  g.HTMLElement = dom.window.HTMLElement;
  g.Event = dom.window.Event;
  g.CustomEvent = dom.window.CustomEvent;
  g.MutationObserver = dom.window.MutationObserver;
  g.localStorage = dom.window.localStorage;
  g.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  dom.window.HTMLElement.prototype.scrollTo = () => {};
  g.IS_REACT_ACT_ENVIRONMENT = true;

  const templateApiCalls: Array<{ method: string; url: string; body?: any }> = [];
  const profileUpdates: any[] = [];

  g.fetch = async (input: any, init?: any) => {
    const urlStr = typeof input === 'string' ? input : input?.url || '';
    const fullUrl = urlStr.startsWith('http') ? urlStr : `http://localhost:3000${urlStr}`;
    const method = (init?.method || 'GET').toUpperCase();
    const bodyStr = init?.body ? String(init.body) : undefined;
    const reqInit: any = {
      method,
      headers: { 'Content-Type': 'application/json' },
      ...(bodyStr && method !== 'GET' ? { body: bodyStr } : {}),
    };

    if (urlStr.includes('/api/profile/update')) {
      if (bodyStr) profileUpdates.push(JSON.parse(bodyStr));
      return updateProfilePUT(new NextRequest(fullUrl, reqInit));
    }
    if (urlStr.includes('/api/profile/list')) {
      return new Response(JSON.stringify({ success: true, profiles: [clone(BASE_PROFILE)] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (urlStr.includes('/api/share/recipients')) {
      return recipientsGET(new NextRequest(fullUrl, reqInit));
    }
    if (urlStr.includes('/api/share/links')) {
      if (method === 'POST') return shareLinksPOST(new NextRequest(fullUrl, reqInit));
      return shareLinksGET(new NextRequest(fullUrl, reqInit));
    }
    if (urlStr.includes('/api/share/templates/')) {
      const id = decodeURIComponent(urlStr.split('/api/share/templates/')[1].split('?')[0]);
      templateApiCalls.push({ method, url: urlStr, body: bodyStr ? JSON.parse(bodyStr) : undefined });
      if (method === 'PATCH') {
        return templatePATCH(new NextRequest(fullUrl, reqInit), { params: Promise.resolve({ id }) });
      }
      if (method === 'POST') {
        return templateDuplicatePOST(new NextRequest(fullUrl, reqInit), { params: Promise.resolve({ id }) });
      }
      if (method === 'DELETE') {
        return templateDELETE(new NextRequest(fullUrl, reqInit), { params: Promise.resolve({ id }) });
      }
    }
    if (urlStr.endsWith('/api/share/templates') || urlStr.includes('/api/share/templates?')) {
      if (method !== 'GET') {
        templateApiCalls.push({ method, url: urlStr, body: bodyStr ? JSON.parse(bodyStr) : undefined });
      }
      if (method === 'POST') return templatesPOST(new NextRequest(fullUrl, reqInit));
      return templatesGET(new NextRequest(fullUrl, reqInit));
    }
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  return {
    dom,
    templateApiCalls,
    profileUpdates,
    cleanup: () => {
      g.window = saved.window;
      g.self = saved.self;
      g.document = saved.document;
      Object.defineProperty(g, 'navigator', { value: saved.navigator, configurable: true, writable: true });
      g.HTMLElement = saved.HTMLElement;
      g.Event = saved.Event;
      g.CustomEvent = saved.CustomEvent;
      g.MutationObserver = saved.MutationObserver;
      g.ResizeObserver = saved.ResizeObserver;
      g.localStorage = saved.localStorage;
      g.fetch = saved.fetch;
      g.IS_REACT_ACT_ENVIRONMENT = saved.IS_REACT_ACT_ENVIRONMENT;
    },
  };
}

function setNativeInput(el: HTMLInputElement | HTMLTextAreaElement, value: string, domWindow: any) {
  const proto =
    el instanceof domWindow.HTMLTextAreaElement
      ? domWindow.HTMLTextAreaElement.prototype
      : domWindow.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter?.call(el, value);
  el.dispatchEvent(new domWindow.Event('input', { bubbles: true }));
  el.dispatchEvent(new domWindow.Event('change', { bubbles: true }));
}

let passed = 0;
async function test(name: string, fn: () => Promise<void>) {
  await fn();
  passed++;
  console.log(`  [PASS] ${name}`);
}

async function runTests() {
  console.log('\n================================================================');
  console.log('   MOBILE PHONE EDIT/SHARE, SHARE LAYOUT, TEMPLATES & SETTINGS  ');
  console.log('================================================================\n');

  collections.users = [{ ...OWNER_USER, _id: OWNER_USER.id }];
  collections.profiles = [clone({ ...BASE_PROFILE, _id: BASE_PROFILE.id })];

  await test('Settings removes field ON/OFF controls while retaining visibility, appearance & quick actions', async () => {
    const env = setupDomAndFetch();
    try {
      const React = await import('react');
      const { createRoot } = await import('react-dom/client');
      const { AppRouterContext } = await import('next/dist/shared/lib/app-router-context.shared-runtime');
      const { ThemeProvider } = await import('../src/context/ThemeContext');
      const { SettingsPageClient } = await import('../src/components/shell/SettingsPageClient');

      const mockRouter: any = {
        back: () => {},
        forward: () => {},
        refresh: () => {},
        push: () => {},
        replace: () => {},
        prefetch: () => {},
        bfcacheId: 'test',
      };

      const container = env.dom.window.document.getElementById('root')!;
      const root = createRoot(container);
      await React.act(async () => {
        root.render(
          React.createElement(
            AppRouterContext.Provider,
            { value: mockRouter },
            React.createElement(
              ThemeProvider,
              null,
              React.createElement(SettingsPageClient, {
                profiles: [clone(BASE_PROFILE)],
                user: OWNER_USER,
              })
            )
          )
        );
      });

      const text = container.textContent || '';
      assert.ok(text.toLowerCase().includes('profile visibility'), 'Profile visibility remains in Settings');
      assert.ok(text.includes('Card Base Appearance'), 'Card Base Appearance remains in Settings');
      assert.ok(text.includes('Quick Actions'), 'Quick Actions remains in Settings');
      assert.ok(!text.includes('Connection Permissions'), 'Connection Permissions card is removed from Settings');
      assert.ok(!text.includes('Show in Profile'), 'Show in Profile label is removed from Settings');
      assert.strictEqual(
        container.querySelectorAll('[aria-label*="connection visibility" i]').length,
        0,
        'No field visibility ON/OFF controls render in Settings'
      );

      await React.act(async () => {
        root.unmount();
      });
    } finally {
      env.cleanup();
    }
  });

  await test('Share moves action methods to bottom, provides global Select All / Clear All, and uses Select group', async () => {
    const env = setupDomAndFetch();
    try {
      const React = await import('react');
      const { createRoot } = await import('react-dom/client');
      const { UnifiedShareWorkspace } = await import('../src/components/sharing/UnifiedShareWorkspace');

      const container = env.dom.window.document.getElementById('root')!;
      const root = createRoot(container);
      await React.act(async () => {
        root.render(
          React.createElement(UnifiedShareWorkspace, {
            isOpen: true,
            onClose: () => {},
            profile: clone(BASE_PROFILE),
            userProfiles: [clone(BASE_PROFILE)],
          })
        );
      });
      await React.act(async () => {
        await new Promise((r) => setTimeout(r, 40));
      });

      const buttons = Array.from(container.querySelectorAll('button'));
      assert.strictEqual(
        buttons.filter((b) => (b.textContent || '').trim() === 'Select all').length,
        0,
        'Group buttons must no longer say "Select all"'
      );
      assert.ok(
        buttons.some((b) => (b.textContent || '').trim() === 'Select group' || (b.textContent || '').trim() === 'Clear group'),
        'Groups use "Select group" / "Clear group"'
      );

      const bottomSection = container.querySelector('[data-testid="share-methods-bottom-section"]') as HTMLElement | null;
      const globalControls = container.querySelector('[data-testid="share-global-selection-controls"]') as HTMLElement | null;
      assert.ok(bottomSection && globalControls, 'Global field controls and bottom sharing section exist');
      const bottomText = bottomSection!.textContent || '';
      assert.ok(bottomText.includes('Choose How to Share Your Profile'), 'Clear bottom heading rendered');
      for (const methodLabel of ['QR code', 'Copy link', 'Tap phones', 'vCard', 'Send via...', 'Direct Public Profile URL', 'Copy Public URL']) {
        assert.ok(bottomText.includes(methodLabel), `Bottom section contains ${methodLabel}`);
      }
      assert.ok(
        Boolean(globalControls!.compareDocumentPosition(bottomSection!) & env.dom.window.Node.DOCUMENT_POSITION_FOLLOWING),
        'Sharing methods section appears AFTER profile field groups at the bottom'
      );

      // Click Global Select All -> includes normal + normal custom field, excludes Never Share & hidden & unconfirmed Private
      const selectAllBtn = Array.from(globalControls!.querySelectorAll('button')).find(
        (b) => (b.textContent || '').trim() === 'Select All'
      ) as HTMLButtonElement | undefined;
      assert.ok(selectAllBtn);
      await React.act(async () => {
        selectAllBtn!.click();
      });

      const portfolioSwitch = container.querySelector('button[aria-label="Toggle Design Portfolio"]') as HTMLElement | null;
      const ibanSwitch = container.querySelector('button[aria-label="Toggle Bank IBAN"]') as HTMLElement | null;
      const privateSwitch = container.querySelector('button[aria-label="Toggle Private Residence"]') as HTMLElement | null;
      const servicesSwitch = container.querySelector('button[aria-label="Toggle Services"]') as HTMLElement | null;
      assert.strictEqual(portfolioSwitch?.getAttribute('aria-checked'), 'true', 'Normal custom field selected by Select All');
      assert.strictEqual(ibanSwitch?.getAttribute('aria-checked'), 'false', 'Never Share item excluded by Select All');
      assert.strictEqual(privateSwitch?.getAttribute('aria-checked'), 'false', 'Unconfirmed Private item excluded by Select All');
      if (servicesSwitch) {
        assert.strictEqual(servicesSwitch.getAttribute('aria-checked'), 'false', 'Owner-hidden field excluded by Select All');
      }

      // Click Global Clear All -> clears all selected fields
      const clearAllBtn = Array.from(globalControls!.querySelectorAll('button')).find(
        (b) => (b.textContent || '').trim() === 'Clear All'
      ) as HTMLButtonElement | undefined;
      assert.ok(clearAllBtn && !clearAllBtn.disabled);
      await React.act(async () => {
        clearAllBtn!.click();
      });
      assert.ok((container.textContent || '').includes('Sharing 0 of '), 'Clear All resets count to 0');
      assert.strictEqual(portfolioSwitch?.getAttribute('aria-checked'), 'false', 'Clear All unchecks selected fields');

      await React.act(async () => {
        root.unmount();
      });
    } finally {
      env.cleanup();
    }
  });

  await test('Share auto-saves active custom templates, protects built-ins, and prompts on unsaved selections', async () => {
    collections.share_templates = [];
    const env = setupDomAndFetch();
    try {
      const React = await import('react');
      const { createRoot } = await import('react-dom/client');
      const { UnifiedShareWorkspace } = await import('../src/components/sharing/UnifiedShareWorkspace');

      const container = env.dom.window.document.getElementById('root')!;
      const root = createRoot(container);
      await React.act(async () => {
        root.render(
          React.createElement(UnifiedShareWorkspace, {
            isOpen: true,
            onClose: () => {},
            profile: clone(BASE_PROFILE),
            userProfiles: [clone(BASE_PROFILE)],
          })
        );
      });
      await React.act(async () => {
        await new Promise((r) => setTimeout(r, 50));
      });

      // 1. Modify default built-in preset ("General") -> wait -> built-in NOT patched, unsaved prompt appears -> Not Now
      const toggleBio = (container.querySelector('button[aria-label="Toggle Biography & Tagline"]') ||
        container.querySelector('button[aria-label="Toggle Email Address"]')) as HTMLButtonElement | null;
      assert.ok(toggleBio);
      await React.act(async () => {
        toggleBio!.click();
      });
      await React.act(async () => {
        await new Promise((r) => setTimeout(r, 650));
      });
      assert.strictEqual(
        env.templateApiCalls.filter((c) => c.method === 'PATCH').length,
        0,
        'Modifying built-in preset must never PATCH /api/share/templates'
      );
      const promptEl = container.querySelector('[data-testid="unsaved-template-prompt"]');
      assert.ok(promptEl, 'Unsaved custom selection prompt renders when no equivalent template exists');
      assert.ok((promptEl!.textContent || '').includes('This field selection is not saved as a template. Would you like to add it to your Templates?'));

      const notNowBtn = Array.from(promptEl!.querySelectorAll('button')).find(
        (b) => (b.textContent || '').trim() === 'Not Now'
      ) as HTMLButtonElement | undefined;
      assert.ok(notNowBtn);
      await React.act(async () => {
        notNowBtn!.click();
      });
      assert.strictEqual(container.querySelectorAll('[data-testid="unsaved-template-prompt"]').length, 0, 'Not Now dismisses prompt');
      assert.strictEqual(
        env.templateApiCalls.filter((c) => c.method === 'POST').length,
        0,
        'Not Now must not create a template'
      );

      // 2. Switch preset ("Personal"), modify field -> Add to Templates -> creates template
      const personalPresetBtn = Array.from(container.querySelectorAll('button')).find(
        (b) => (b.textContent || '').trim() === 'Personal'
      ) as HTMLButtonElement | undefined;
      assert.ok(personalPresetBtn);
      await React.act(async () => {
        personalPresetBtn!.click();
      });
      const togglePortfolio = container.querySelector('button[aria-label="Toggle Design Portfolio"]') as HTMLButtonElement | null;
      assert.ok(togglePortfolio);
      await React.act(async () => {
        togglePortfolio!.click();
      });
      await React.act(async () => {
        await new Promise((r) => setTimeout(r, 650));
      });

      const addTplBtn = Array.from(container.querySelector('[data-testid="unsaved-template-prompt"]')!.querySelectorAll('button')).find(
        (b) => (b.textContent || '').trim() === 'Add to Templates'
      ) as HTMLButtonElement | undefined;
      assert.ok(addTplBtn);
      await React.act(async () => {
        addTplBtn!.click();
      });
      const nameInput = container.querySelector('input[aria-label="Template name"]') as HTMLInputElement;
      const descInput = container.querySelector('input[aria-label="Template description"]') as HTMLInputElement;
      await React.act(async () => {
        setNativeInput(nameInput, 'Recruiter Kit', env.dom.window);
        setNativeInput(descInput, 'Curated portfolio preset', env.dom.window);
      });
      const saveTplFormBtn = Array.from(container.querySelector('[data-testid="unsaved-template-prompt"]')!.querySelectorAll('button')).find(
        (b) => (b.textContent || '').trim() === 'Save Template'
      ) as HTMLButtonElement | undefined;
      await React.act(async () => {
        saveTplFormBtn!.click();
        await new Promise((r) => setTimeout(r, 40));
      });
      assert.strictEqual(env.templateApiCalls.filter((c) => c.method === 'POST').length, 1, 'Add to Templates creates template via POST');
      assert.strictEqual(collections.share_templates.length, 1);

      // 3. Now "Recruiter Kit" is active custom template -> toggling another field auto-saves via PATCH
      const toggleSkills = Array.from(container.querySelectorAll('button[role="switch"]')).find(
        (b) => b.getAttribute('aria-label') === 'Toggle Skills'
      ) as HTMLButtonElement | undefined;
      assert.ok(toggleSkills, 'Toggle Skills switch exists');
      await React.act(async () => {
        toggleSkills!.click();
      });
      await React.act(async () => {
        await new Promise((r) => setTimeout(r, 650));
      });
      const patchCalls = env.templateApiCalls.filter((c) => c.method === 'PATCH');
      assert.strictEqual(patchCalls.length, 1, 'Active custom template auto-saves via PATCH');
      assert.ok((container.querySelector('[data-testid="template-sync-status"]')?.textContent || '').includes('Saved'));

      // 4. Equivalence check: if built-in preset is clicked then manually matching Recruiter Kit, prompt does NOT show
      await React.act(async () => {
        personalPresetBtn!.click();
      });
      await React.act(async () => {
        (container.querySelector('button[aria-label="Toggle Design Portfolio"]') as HTMLButtonElement).click();
      });
      await React.act(async () => {
        (Array.from(container.querySelectorAll('button[role="switch"]')).find(
          (b) => b.getAttribute('aria-label') === 'Toggle Skills'
        ) as HTMLButtonElement).click();
      });
      await React.act(async () => {
        await new Promise((r) => setTimeout(r, 650));
      });
      assert.strictEqual(
        container.querySelectorAll('[data-testid="unsaved-template-prompt"]').length,
        0,
        'No prompt shown when selection matches an existing custom template'
      );

      await React.act(async () => {
        root.unmount();
      });
    } finally {
      env.cleanup();
    }
  });

  await test('Right-side phone Edit & Share open in phone frame and stay synced with Desktop state', async () => {
    const env = setupDomAndFetch();
    collections.profiles = [clone({ ...BASE_PROFILE, _id: BASE_PROFILE.id })];
    try {
      const React = await import('react');
      const { createRoot } = await import('react-dom/client');
      const { AppRouterContext } = await import('next/dist/shared/lib/app-router-context.shared-runtime');
      const { ThemeProvider } = await import('../src/context/ThemeContext');
      const { PublicProfileClient } = await import('../src/app/profile/[identifier]/PublicProfileClient');

      const mockRouter: any = {
        back: () => {},
        forward: () => {},
        refresh: () => {},
        push: () => {},
        replace: () => {},
        prefetch: () => {},
        bfcacheId: 'test',
      };

      const container = env.dom.window.document.getElementById('root')!;
      const root = createRoot(container);
      await React.act(async () => {
        root.render(
          React.createElement(
            AppRouterContext.Provider,
            { value: mockRouter },
            React.createElement(
              ThemeProvider,
              null,
              React.createElement(PublicProfileClient, {
                initialProfile: clone(BASE_PROFILE),
                session: OWNER_USER,
                isOwner: true,
                userProfiles: [clone(BASE_PROFILE)],
              })
            )
          )
        );
      });

      const mobileEditBtn = Array.from(
        container.querySelector('#mobile-profile-scroll-panel')!.querySelectorAll('button')
      ).find((b) => (b.textContent || '').trim() === 'Edit Profile') as HTMLButtonElement;
      await React.act(async () => {
        mobileEditBtn.click();
      });

      assert.strictEqual(
        container.querySelector('[data-testid="mobile-preview-card-shell"]')?.getAttribute('data-editing'),
        'true',
        'Phone enters Edit mode inside phone chassis'
      );

      const phoneNameInput = container.querySelector('#mobile-profile-scroll-panel input[placeholder="Your Full Name"]') as HTMLInputElement;
      assert.ok(phoneNameInput, 'Editable input renders inside right-side phone');
      await React.act(async () => {
        setNativeInput(phoneNameInput, 'Elena Phone Live', env.dom.window);
      });
      assert.ok(
        (container.querySelector('#profile-scroll-panel')!.textContent || '').includes('Elena Phone Live'),
        'Desktop view synchronizes live with phone edits'
      );

      // Discard flow inside phone toolbar
      const phoneCancelBtn = Array.from(
        container.querySelector('[data-testid="mobile-inline-edit-toolbar"]')!.querySelectorAll('button')
      ).find((b) => (b.textContent || '').trim() === 'Cancel') as HTMLButtonElement;
      await React.act(async () => {
        phoneCancelBtn.click();
      });
      assert.ok(container.querySelector('[data-testid="mobile-confirm-discard-bar"]'), 'Discard confirmation renders inside phone');

      const phoneDiscardBtn = Array.from(
        container.querySelector('[data-testid="mobile-confirm-discard-bar"]')!.querySelectorAll('button')
      ).find((b) => (b.textContent || '').trim() === 'Discard') as HTMLButtonElement;
      await React.act(async () => {
        phoneDiscardBtn.click();
      });
      assert.strictEqual(
        container.querySelector('[data-testid="mobile-preview-card-shell"]')?.getAttribute('data-editing'),
        'false',
        'Discard returns phone to preview mode'
      );
      assert.ok(
        (container.querySelector('#mobile-profile-scroll-panel')!.textContent || '').includes('Elena Vance'),
        'Discard reverts unsaved name change'
      );

      // Re-enter Phone Edit, edit Name, and click Done
      const mobileEditBtn2 = Array.from(
        container.querySelector('#mobile-profile-scroll-panel')!.querySelectorAll('button')
      ).find((b) => (b.textContent || '').trim() === 'Edit Profile') as HTMLButtonElement;
      await React.act(async () => {
        mobileEditBtn2.click();
      });
      const phoneNameInput2 = container.querySelector('#mobile-profile-scroll-panel input[placeholder="Your Full Name"]') as HTMLInputElement;
      await React.act(async () => {
        setNativeInput(phoneNameInput2, 'Elena Intermediate', env.dom.window);
      });
      const phoneSaveBtn = Array.from(
        container.querySelector('[data-testid="mobile-inline-edit-toolbar"]')!.querySelectorAll('button')
      ).find((b) => (b.textContent || '').trim() === 'Save') as HTMLButtonElement;
      assert.ok(phoneSaveBtn, 'Explicit Save button exists in phone edit toolbar');
      await React.act(async () => {
        phoneSaveBtn.click();
        await new Promise((r) => setTimeout(r, 40));
      });
      assert.strictEqual(
        container.querySelector('[data-testid="mobile-preview-card-shell"]')?.getAttribute('data-editing'),
        'true',
        'Clicking Save saves without exiting Phone Edit mode'
      );

      // Verify in-phone Sections management drawer opens inside phone frame during Phone Edit
      const phoneSectionsBtn = container.querySelector(
        '#mobile-profile-scroll-panel button[aria-label="Toggle profile sections slider"]'
      ) as HTMLButtonElement | null;
      if (phoneSectionsBtn) {
        await React.act(async () => {
          phoneSectionsBtn.click();
        });
        assert.ok((container.textContent || '').includes('Sections'), 'In-phone Sections drawer opens');
        await React.act(async () => {
          phoneSectionsBtn.click();
        });
      }

      await React.act(async () => {
        setNativeInput(phoneNameInput2, 'Elena Saved Phone', env.dom.window);
      });
      const phoneDoneBtn = Array.from(
        container.querySelector('[data-testid="mobile-inline-edit-toolbar"]')!.querySelectorAll('button')
      ).find((b) => (b.textContent || '').trim() === 'Done') as HTMLButtonElement;
      await React.act(async () => {
        phoneDoneBtn.click();
        await new Promise((r) => setTimeout(r, 60));
      });
      assert.strictEqual(
        container.querySelector('[data-testid="mobile-preview-card-shell"]')?.getAttribute('data-editing'),
        'false',
        'Done saves and exits Phone Edit mode'
      );
      assert.ok(
        (container.querySelector('#mobile-profile-scroll-panel')!.textContent || '').includes('Elena Saved Phone'),
        'Saved name renders in phone preview'
      );

      // Open Share from inside phone
      const mobileShareBtn = Array.from(
        container.querySelector('#mobile-profile-scroll-panel')!.querySelectorAll('button')
      ).find((b) => (b.textContent || '').trim() === 'Share Profile') as HTMLButtonElement;
      await React.act(async () => {
        mobileShareBtn.click();
        await new Promise((r) => setTimeout(r, 40));
      });
      assert.ok(container.querySelector('[data-testid="mobile-share-panel"] [data-testid="unified-share-workspace"]'), 'Share opens inside phone');
      assert.strictEqual(container.querySelectorAll('#mobile-profile-scroll-panel').length, 0, 'Normal phone preview replaced by Share in phone');
      assert.ok(
        container.querySelector('[data-testid="mobile-share-panel"] [data-testid="share-methods-bottom-section"]'),
        'Bottom sharing methods render inside phone Share'
      );

      const backBtn = container.querySelector('[data-testid="mobile-share-panel"] button[aria-label="Back to Profile"]') as HTMLButtonElement;
      await React.act(async () => {
        backBtn.click();
      });
      assert.ok(container.querySelector('#mobile-profile-scroll-panel'), 'Back returns from phone Share to mobile preview');

      await React.act(async () => {
        root.unmount();
      });
    } finally {
      env.cleanup();
    }
  });

  console.log(`\n✓ Suite complete: ${passed} passed, 0 failed.\n`);
}

runTests().catch((err) => {
  console.error('\n✗ Suite FAILED:', err);
  process.exit(1);
});
