import assert from 'node:assert';
import { NextRequest } from 'next/server';

// 1. Setup Environment BEFORE importing app modules
process.env.NODE_ENV = 'development';
process.env.MONGODB_URI = 'mongodb://localhost:27017/avtive_phase2_test';
process.env.SESSION_SECRET = 'avtive-super-secret-key-prod-2026-secure-session-auth';

// 2. Deterministic In-Memory MongoDB Store
const collections: Record<string, any[]> = {
  users: [],
  profiles: [],
  companies: [],
  company_members: [],
  connections: [],
  sessions: [],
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

// 3. Session & Next mocks
const nextHeaders = require('next/headers');
const nextNavigation = require('next/navigation');
const { createSessionToken } = require('../src/lib/auth');

nextNavigation.useRouter = () => ({
  push: () => { },
  replace: () => { },
  prefetch: () => { },
  back: () => { },
  forward: () => { },
  refresh: () => { },
});
nextNavigation.usePathname = () => '/profile/phase2-tester';
nextNavigation.useSearchParams = () => new URLSearchParams();

const OWNER_USER = {
  id: 'usr-phase2-owner',
  name: 'Elena Vance',
  email: 'elena@avtive.test',
  role: 'individual' as const,
  onboardingCompleted: true,
};

let activeUser: typeof OWNER_USER | null = OWNER_USER;

nextHeaders.cookies = async () => ({
  get: (name: string) => {
    if (name === 'avtive_session' && activeUser) {
      return { name, value: createSessionToken(activeUser) };
    }
    return undefined;
  },
  set: () => { },
});

// 4. Import app modules AFTER DB & headers setup
import { ProfileData } from '../src/types/profile';
import { diffProfile, isProfileDirty } from '../src/lib/profileDiff';
import { sanitizeProfileForPublic, mapDocToProfileData, getProfileByIdOrSlug } from '../src/lib/db/profiles';
import { PUT as updateProfilePUT } from '../src/app/api/profile/update/route';
import { POST as uploadPOST } from '../src/app/api/upload/route';
import { normalizeMimeType, uploadToCloudinary } from '../src/lib/storage/cloudinary';
import { v2 as cloudinary } from 'cloudinary';
import { getThemeConfig } from '../src/components/ui/themeStyles';
import { POST as registerPOST } from '../src/app/api/auth/register/route';
import { ExchangeContactModal } from '../src/components/modals/ExchangeContactModal';

const SAMPLE_PROFILE: ProfileData = {
  id: 'prof-phase2-1',
  userId: OWNER_USER.id,
  name: 'Elena Vance',
  slug: 'phase2-tester',
  username: 'phase2-tester',
  type: 'individual',
  theme: 'editorial',
  headline: 'Principal Systems Designer',
  company: 'Monolith Labs',
  location: 'Zurich, Switzerland',
  bio: 'Building minimalist identity infrastructure.',
  about: 'Focused on high-trust digital identity systems.',
  email: 'elena@avtive.test',
  phone: '+41 44 555 0100',
  avatar: 'https://res.cloudinary.com/demo/image/upload/v1/sample.jpg',
  skills: [{ name: 'Architecture', category: 'Engineering', level: 'Expert' }],
  experiences: [
    {
      id: 'exp-1',
      role: 'Lead Architect',
      company: 'Monolith Labs',
      period: '2022 - Present',
    },
  ],
  projects: [
    {
      id: 'proj-1',
      title: 'Zero-Color OS',
      description: 'Minimalist UI framework',
    },
  ],
  socials: [{ platform: 'github', url: 'https://github.com/elenavance', visible: true }],
  profileVisibility: 'public',
  backgroundType: 'default',
  sectionOrder: ['personalDetails', 'contactInfo', 'experience', 'projects', 'skills'],
  sectionVisibility: {
    personalDetails: true,
    contactInfo: true,
    experience: true,
    projects: true,
    skills: true,
  },
};

async function runTests() {
  console.log('\n===============================================================');
  console.log('   PHASE 2 TEST SUITE: EDITOR REDESIGN, PRIVACY & B&W THEME    ');
  console.log('===============================================================');

  let passed = 0;
  async function test(name: string, fn: () => Promise<void> | void) {
    process.stdout.write(`  [RUN] ${name}... `);
    await fn();
    passed++;
    console.log('PASS');
  }

  // Seed DB
  collections.users.push({ ...OWNER_USER });
  collections.profiles.push(clone(SAMPLE_PROFILE));

  // ── 1. Theme System Check ───────────────────────────────────────────────
  await test('Minimalist black & white system theme is the default editorial config', () => {
    const editorial = getThemeConfig('editorial');
    const fallback = getThemeConfig('default');
    assert.ok(editorial.btnPrimary.includes('bg-black'), 'Editorial primary CTA must use black light surface');
    assert.ok(editorial.btnPrimary.includes('dark:bg-white'), 'Editorial primary CTA must invert to white in dark mode');
    assert.ok(editorial.cardBg.includes('bg-white'), 'Editorial card surface must be pure white');
    assert.strictEqual(fallback.btnPrimary, editorial.btnPrimary, 'Default theme must match minimalist B&W editorial');
  });

  // ── 2. Server Privacy Enforcement (`Private shows your name only`) ─────
  await test('sanitizeProfileForPublic strips all non-name data for non-owners when profileVisibility is private', () => {
    const privDoc: ProfileData = {
      ...clone(SAMPLE_PROFILE),
      profileVisibility: 'private',
      backgroundType: 'image',
      customBackgroundImage: 'https://images.unsplash.com/photo-1513694203232-719a280e022f',
      resumeUrl: 'https://res.cloudinary.com/demo/raw/upload/v1/cv.pdf',
      resumeFileName: 'Elena_CV.pdf',
    };

    const visitorView = sanitizeProfileForPublic(privDoc, false);
    assert.strictEqual(visitorView.name, 'Elena Vance');
    assert.strictEqual(visitorView.profileVisibility, 'private');
    assert.strictEqual(visitorView.headline, '');
    assert.strictEqual(visitorView.bio, '');
    assert.strictEqual(visitorView.about, '');
    assert.strictEqual(visitorView.email, '');
    assert.strictEqual(visitorView.phone, '');
    assert.strictEqual(visitorView.avatar, '');
    assert.strictEqual(visitorView.resumeUrl, '');
    assert.strictEqual(visitorView.customBackgroundImage, '');
    assert.deepStrictEqual(visitorView.experiences, []);
    assert.deepStrictEqual(visitorView.projects, []);
    assert.deepStrictEqual(visitorView.socials, []);

    const ownerView = sanitizeProfileForPublic(privDoc, true);
    assert.strictEqual(ownerView.headline, 'Principal Systems Designer');
    assert.strictEqual(ownerView.email, 'elena@avtive.test');
    assert.strictEqual(ownerView.resumeUrl, 'https://res.cloudinary.com/demo/raw/upload/v1/cv.pdf');
    assert.strictEqual(ownerView.customBackgroundImage, 'https://images.unsplash.com/photo-1513694203232-719a280e022f');
  });

  // ── 3. Profile Diff & Persistence for Phase 2 Fields ────────────────────
  await test('PUT /api/profile/update persists profileVisibility, backgroundType, customBackgroundImage/Video & resumeUrl', async () => {
    activeUser = OWNER_USER;
    const nextState: ProfileData = {
      ...SAMPLE_PROFILE,
      profileVisibility: 'private',
      backgroundType: 'video',
      customBackgroundVideo: 'preset:waves',
      resumeUrl: 'https://res.cloudinary.com/demo/raw/upload/v1/resume.pdf',
      resumeFileName: 'Elena_Resume.pdf',
    };

    assert.strictEqual(isProfileDirty(SAMPLE_PROFILE, nextState), true);
    const diff = diffProfile(SAMPLE_PROFILE, nextState);
    assert.strictEqual(diff.hasChanges, true);
    assert.strictEqual(diff.patch.profileVisibility, 'private');
    assert.strictEqual(diff.patch.backgroundType, 'video');

    const req = new NextRequest('http://localhost:3000/api/profile/update', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        profileId: SAMPLE_PROFILE.id,
        updatedData: diff.patch,
        clearFields: diff.clearFields,
      }),
    });
    const res = await updateProfilePUT(req);
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.profile.profileVisibility, 'private');
    assert.strictEqual(data.profile.backgroundType, 'video');
    assert.strictEqual(data.profile.customBackgroundVideo, 'preset:waves');
    assert.strictEqual(data.profile.resumeUrl, 'https://res.cloudinary.com/demo/raw/upload/v1/resume.pdf');

    const stored = await getProfileByIdOrSlug(SAMPLE_PROFILE.id);
    assert.ok(stored);
    const mapped = mapDocToProfileData(stored);
    assert.strictEqual(mapped.profileVisibility, 'private');
    assert.strictEqual(mapped.resumeFileName, 'Elena_Resume.pdf');

    // Reset back to public for UI test
    collections.profiles[0] = clone(SAMPLE_PROFILE);
  });

  // ── 4. PDF Upload Signature Guard ───────────────────────────────────────
  await test('POST /api/upload validates %PDF signature for documents bucket', async () => {
    activeUser = OWNER_USER;
    const formData = new FormData();
    const fakePdf = new File([new Uint8Array([0x48, 0x65, 0x6c, 0x6c, 0x6f])], 'spoof.pdf', {
      type: 'application/pdf',
    });
    formData.append('file', fakePdf);
    formData.append('bucket', 'documents');

    const req = new NextRequest('http://localhost:3000/api/upload', {
      method: 'POST',
      body: formData as any,
    });
    const res = await uploadPOST(req);
    assert.strictEqual(res.status, 400, 'Spoofed non-%PDF bytes must be rejected');
  });

  // ── 4b. Parameterized WebM Audio (audio/webm;codecs=opus) Voice Intro Upload ─
  await test('POST /api/upload & uploadToCloudinary support audio/webm;codecs=opus via binary stream', async () => {
    activeUser = OWNER_USER;
    assert.strictEqual(normalizeMimeType('audio/webm;codecs=opus'), 'audio/webm');
    assert.strictEqual(normalizeMimeType('video/webm;codecs=vp8,opus'), 'video/webm');

    const prevCloud = process.env.CLOUDINARY_CLOUD_NAME;
    const prevKey = process.env.CLOUDINARY_API_KEY;
    const prevSecret = process.env.CLOUDINARY_API_SECRET;
    process.env.CLOUDINARY_CLOUD_NAME = 'demo-cloud';
    process.env.CLOUDINARY_API_KEY = '123456';
    process.env.CLOUDINARY_API_SECRET = 'secret-key';

    let capturedOptions: any = null;
    let streamedBytes: Buffer[] = [];
    const origUploadStream = cloudinary.uploader.upload_stream;

    (cloudinary.uploader as any).upload_stream = (opts: any, cb: any) => {
      capturedOptions = opts;
      streamedBytes = [];
      return {
        end: (buf: Buffer) => {
          streamedBytes.push(Buffer.from(buf));
          cb(null, {
            secure_url: 'https://res.cloudinary.com/demo-cloud/video/upload/v1/voice_intro.webm',
            public_id: `${opts.folder}/${opts.public_id}`,
            bytes: buf.length,
            format: 'webm',
          });
        },
      };
    };

    try {
      const webmHeader = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01]);
      const directRes = await uploadToCloudinary(webmHeader, 'voice_test.webm', 'audio/webm;codecs=opus', 'media');
      assert.strictEqual(directRes.success, true);
      assert.strictEqual(directRes.mimeType, 'audio/webm');
      assert.strictEqual(capturedOptions?.resource_type, 'video');
      assert.strictEqual(Buffer.concat(streamedBytes).equals(webmHeader), true);

      const formData = new FormData();
      const voiceFile = new File([webmHeader], 'voice_intro.webm', {
        type: 'audio/webm;codecs=opus',
      });
      formData.append('file', voiceFile);
      formData.append('field', 'introductionMedia');

      const req = new NextRequest('http://localhost:3000/api/upload', {
        method: 'POST',
        body: formData as any,
      });
      const res = await uploadPOST(req);
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.mimeType, 'audio/webm');
      assert.ok(body.url.startsWith('https://'));
    } finally {
      (cloudinary.uploader as any).upload_stream = origUploadStream;
      if (prevCloud === undefined) delete process.env.CLOUDINARY_CLOUD_NAME;
      else process.env.CLOUDINARY_CLOUD_NAME = prevCloud;
      if (prevKey === undefined) delete process.env.CLOUDINARY_API_KEY;
      else process.env.CLOUDINARY_API_KEY = prevKey;
      if (prevSecret === undefined) delete process.env.CLOUDINARY_API_SECRET;
      else process.env.CLOUDINARY_API_SECRET = prevSecret;
    }
  });

  // ── 5. React 19 + JSDOM P3 In-Page Editor, Share Workspace & PublicProfileClient Modes ──
  await test('ProfileEditorView renders in-page without dialog/backdrop, supports Background/Identity/Visibility/Sections, Cancel/Done, & PublicProfileClient screen switching', async () => {
    activeUser = OWNER_USER;
    const { JSDOM } = await import('jsdom');
    const dom = new JSDOM('<!doctype html><html><body><div id="p3-root"></div></body></html>', {
      url: 'http://localhost:3000/profile/phase2-tester?edit=true',
    });

    const g = globalThis as any;
    const prevWindow = g.window;
    const prevSelf = g.self;
    const prevDocument = g.document;
    const prevNavigator = g.navigator;
    const prevHTMLElement = g.HTMLElement;
    const prevEvent = g.Event;
    const prevCustomEvent = g.CustomEvent;
    const prevMutationObserver = g.MutationObserver;
    const prevResizeObserver = g.ResizeObserver;
    const prevLocalStorage = g.localStorage;
    const prevFetch = g.fetch;
    const prevAct = g.IS_REACT_ACT_ENVIRONMENT;

    g.window = dom.window;
    g.self = dom.window;
    g.document = dom.window.document;
    Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true, writable: true });
    g.HTMLElement = dom.window.HTMLElement;
    g.Event = dom.window.Event;
    g.CustomEvent = dom.window.CustomEvent;
    g.MutationObserver = dom.window.MutationObserver;
    g.localStorage = dom.window.localStorage;
    g.ResizeObserver = class {
      observe() { }
      unobserve() { }
      disconnect() { }
    };
    dom.window.HTMLElement.prototype.scrollIntoView = () => { };
    dom.window.HTMLElement.prototype.scrollTo = () => { };
    g.IS_REACT_ACT_ENVIRONMENT = true;

    let lastPutPayload: any = null;
    const putPayloads: any[] = [];
    g.fetch = async (input: any, init?: any) => {
      const urlStr = typeof input === 'string' ? input : input?.url || '';
      if (urlStr.includes('/api/profile/update')) {
        lastPutPayload = init?.body ? JSON.parse(init.body) : null;
        if (lastPutPayload) putPayloads.push(lastPutPayload);
        return updateProfilePUT(
          new NextRequest('http://localhost:3000/api/profile/update', {
            method: init?.method || 'PUT',
            body: init?.body,
            headers: { 'Content-Type': 'application/json' },
          })
        );
      }
      if (urlStr.includes('/api/profile/list')) {
        return new Response(JSON.stringify({ success: true, profiles: [clone(SAMPLE_PROFILE)] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (urlStr.includes('/api/share/recipients')) {
        return new Response(JSON.stringify({ recipients: [], availableLabels: [], emailConfigured: false }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (urlStr.includes('/api/share/links')) {
        return new Response(JSON.stringify({ links: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (urlStr.includes('/api/share/templates')) {
        return new Response(JSON.stringify({ templates: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    try {
      const React = await import('react');
      const { createRoot } = await import('react-dom/client');
      const { ThemeProvider } = await import('../src/context/ThemeContext');
      const { ProfileEditorProvider } = await import('../src/context/ProfileEditorContext');
      const { ProfileEditorView } = await import('../src/components/editor/ProfileEditorView');
      const { PublicProfileClient } = await import('../src/app/profile/[identifier]/PublicProfileClient');
      const { AvtiveDigitalCard } = await import('../src/components/card/AvtiveDigitalCard');
      const { resolveScreenModeFromSearch, buildProfileUrlForMode } = await import('../src/lib/profileScreenMode');
      const { BackgroundRenderer } = await (async () => ({
        BackgroundRenderer: await import('../src/components/editor/BackgroundRenderer'),
      }))();

      assert.strictEqual(
        BackgroundRenderer.resolveBackgroundMode({ backgroundType: 'image', customBackgroundImage: 'https://img/a.jpg' }),
        'image'
      );
      assert.strictEqual(
        BackgroundRenderer.getBackgroundDescription({ backgroundType: 'occasion', activeBackgroundThemeId: 'eid-mubarak' }),
        'Occasion · Eid Mubarak'
      );
      assert.strictEqual(
        BackgroundRenderer.getBackgroundDescription({ backgroundType: 'occasion', activeBackgroundThemeId: 'unknown-id' }),
        'Occasion theme'
      );

      // URL & Screen State helper checks
      assert.deepStrictEqual(resolveScreenModeFromSearch('?edit=true&share=true', true), {
        mode: 'edit',
        needsUrlNormalization: true,
      });
      assert.deepStrictEqual(resolveScreenModeFromSearch('?edit=true&share=true', false), {
        mode: 'share',
        needsUrlNormalization: true,
      });
      assert.deepStrictEqual(resolveScreenModeFromSearch('?edit=true', false), {
        mode: 'preview',
        needsUrlNormalization: true,
      });
      assert.strictEqual(buildProfileUrlForMode('elena-v', 'edit'), '/profile/elena-v?edit=true');
      assert.strictEqual(buildProfileUrlForMode('elena-v', 'share'), '/profile/elena-v?share=true');
      assert.strictEqual(buildProfileUrlForMode('elena-v', 'preview'), '/profile/elena-v');

      const container = dom.window.document.getElementById('p3-root')!;
      const root = createRoot(container);

      let cancelCalled = false;
      let doneSavedProfile: ProfileData | null = null;

      await React.act(async () => {
        root.render(
          React.createElement(
            ProfileEditorProvider,
            { initialProfile: clone(SAMPLE_PROFILE), userProfiles: [clone(SAMPLE_PROFILE)] },
            React.createElement(ProfileEditorView, {
              profile: clone(SAMPLE_PROFILE),
              theme: getThemeConfig('editorial'),
              onCancelClose: () => {
                cancelCalled = true;
              },
              onDoneClose: (saved) => {
                doneSavedProfile = saved;
              },
              onSavePartial: async (partial) => ({ ...SAMPLE_PROFILE, ...partial }),
            })
          )
        );
      });

      const editorEl = container.querySelector('[data-testid="profile-editor-view"]');
      assert.ok(editorEl, 'In-page ProfileEditorView container must mount');
      assert.strictEqual(container.querySelector('[role="dialog"]'), null, 'In-page editor must NOT be inside a dialog');
      assert.strictEqual(container.querySelector('[aria-modal="true"]'), null, 'In-page editor must NOT set aria-modal');
      assert.ok(!editorEl!.className.includes('fixed'), 'In-page editor must NOT use fixed overlay positioning');
      assert.ok(!editorEl!.className.includes('rounded-t-3xl'), 'In-page editor must NOT use bottom-sheet popup chrome');

      const text = container.textContent || '';
      assert.ok(text.includes('Cancel'), 'P3 header must include Cancel');
      assert.ok(text.includes('EDITING'), 'P3 header must include EDITING');
      assert.ok(text.includes('Done'), 'P3 header must include Done');
      assert.ok(text.includes('Background'), 'Background card must render');
      assert.ok(text.includes('Profile Identity'), 'Profile Identity card must render');
      assert.ok(/profile visibility/i.test(text), 'Profile Visibility card must render');
      assert.ok(text.includes('Private shows your name only'), 'Private visibility description must appear');

      // Expand background selector & verify 3 categories + Birthday occasion theme
      const changeBgBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Change background')
      );
      assert.ok(changeBgBtn, 'Change background button must be rendered');
      await React.act(async () => {
        changeBgBtn!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
      });
      const bgText = container.textContent || '';
      assert.ok(bgText.includes('Image'), 'Image category must exist');
      assert.ok(bgText.includes('Animated Video'), 'Animated Video category must exist');
      assert.ok(bgText.includes('Occasion'), 'Occasion category must exist');

      const occasionTab = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Occasion'
      );
      assert.ok(occasionTab, 'Occasion tab button must exist');
      await React.act(async () => {
        occasionTab!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
      });
      assert.ok(
        (container.textContent || '').includes('Birthday'),
        'Existing Birthday occasion theme must remain available in Occasion tab'
      );

      // Expand Experience card & test + Add to Experience + Cancel unsaved prompt
      const expExpandBtn = container.querySelector('button[aria-label="Expand Experience"]');
      assert.ok(expExpandBtn, 'Experience expand toggle must exist');
      await React.act(async () => {
        expExpandBtn!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
      });
      assert.ok(
        (container.textContent || '').includes('Lead Architect'),
        'Existing experience item must render in expanded card'
      );
      const addToExpBtn = container.querySelector('[data-testid="add-to-experience"]');
      assert.ok(addToExpBtn, '+ Add to Experience button must render');
      await React.act(async () => {
        addToExpBtn!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
      });
      assert.ok(
        (container.textContent || '').includes('New Role'),
        'Clicking + Add to Experience must append editable item'
      );

      // Click Private visibility -> marks dirty, test Done saves via API
      const privateBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Private')
      );
      assert.ok(privateBtn, 'Private visibility button must exist');
      await React.act(async () => {
        privateBtn!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
      });

      // Clicking Cancel while dirty asks confirmation rather than closing blindly
      const cancelBtn = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Cancel'
      );
      assert.ok(cancelBtn);
      await React.act(async () => {
        cancelBtn!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
      });
      assert.ok(
        (container.textContent || '').includes('Discard unsaved changes?'),
        'Cancel with dirty changes must show discard confirmation'
      );
      assert.strictEqual(cancelCalled, false, 'Cancel must wait for confirmation before closing when dirty');

      // Keep editing and click Done -> flushes & saves to real DB handler
      const keepEditingBtn = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Keep editing'
      );
      assert.ok(keepEditingBtn);
      await React.act(async () => {
        keepEditingBtn!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
      });

      const doneBtn = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Done'
      );
      assert.ok(doneBtn);
      await React.act(async () => {
        doneBtn!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
        for (let i = 0; i < 30 && !doneSavedProfile; i++) {
          await new Promise((r) => setTimeout(r, 100));
        }
      });
      assert.ok(lastPutPayload, 'Done must trigger real /api/profile/update');
      const sentVisibilityPrivate = putPayloads.some(
        (p) => (p.patch?.profileVisibility ?? p.updatedData?.profileVisibility) === 'private'
      );
      assert.strictEqual(sentVisibilityPrivate, true, 'profileVisibility private must be persisted in /api/profile/update');
      assert.ok(doneSavedProfile, 'Done must resolve with saved profile');
      assert.strictEqual((doneSavedProfile as ProfileData).profileVisibility, 'private');

      // Test Cancel + Discard after making a new unsaved edit: must preserve previously saved changes
      const publicBtn = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Public'
      );
      assert.ok(publicBtn);
      await React.act(async () => {
        publicBtn!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
      });
      await React.act(async () => {
        cancelBtn!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
      });
      const discardBtn = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Discard'
      );
      assert.ok(discardBtn, 'Discard button must appear in confirmation bar');
      await React.act(async () => {
        discardBtn!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
      });
      assert.strictEqual(cancelCalled, true, 'Confirming Discard must call onCancelClose');

      // Render public AvtiveDigitalCard with private profile for visitor (!canEdit)
      await React.act(async () => {
        root.render(
          React.createElement(
            ProfileEditorProvider,
            { initialProfile: clone(SAMPLE_PROFILE), userProfiles: [] },
            React.createElement(AvtiveDigitalCard, {
              profile: { ...clone(SAMPLE_PROFILE), profileVisibility: 'private' },
              canEdit: false,
              isEditing: false,
              isDark: false,
              onSaveContact: () => { },
              onOpenShare: () => { },
              onOpenConnect: () => { },
              onOpenQRModal: () => { },
              onOpenResumeModal: () => { },
              onSelectProject: () => { },
            })
          )
        );
      });

      const visitorText = container.textContent || '';
      assert.ok(visitorText.includes('Elena Vance'), 'Private visitor view must show profile name');
      assert.ok(visitorText.includes('Private profile'), 'Private visitor view must indicate private state');
      assert.ok(!visitorText.includes('Zero-Color OS'), 'Private visitor view must hide projects');
      assert.ok(!visitorText.includes('elena@avtive.test'), 'Private visitor view must hide email');

      // ── 6. Full PublicProfileClient In-Page Mode Switching (preview | edit | share) & History ─
      await new Promise((r) => setTimeout(r, 30));
      collections.profiles.splice(0, collections.profiles.length, clone(SAMPLE_PROFILE));
      dom.window.localStorage.clear();
      const { AppRouterContext } = await import(
        'next/dist/shared/lib/app-router-context.shared-runtime'
      );
      const mockAppRouter: any = {
        back: () => { },
        forward: () => { },
        refresh: () => { },
        push: () => { },
        replace: () => { },
        prefetch: () => { },
      };

      dom.window.history.replaceState(null, '', '/profile/phase2-tester');
      await React.act(async () => {
        root.render(
          React.createElement(
            AppRouterContext.Provider,
            { value: mockAppRouter },
            React.createElement(
              ThemeProvider,
              null,
              React.createElement(PublicProfileClient, {
                key: 'public-profile-initial',
                initialProfile: clone(SAMPLE_PROFILE),
                session: OWNER_USER,
                isOwner: true,
                initialIsEditing: false,
                initialIsSharing: false,
                userProfiles: [clone(SAMPLE_PROFILE)],
              })
            )
          )
        );
      });

      // Initially preview mode
      assert.ok((container.textContent || '').includes('Zero-Color OS'), 'Preview renders profile card');
      assert.strictEqual(container.querySelectorAll('[data-testid="profile-editor-view"]').length, 0);
      assert.strictEqual(container.querySelectorAll('[data-testid="unified-share-workspace"]').length, 0);

      // Preview uses persistent DualScreenWorkspace with Desktop screen + synchronized Smartphone Preview frame
      const desktopPanelEl = container.querySelector('#profile-scroll-panel');
      const mobilePanelEl = container.querySelector('#mobile-profile-scroll-panel');
      const desktopNav = desktopPanelEl?.querySelector('[data-testid="profile-section-tabbar"]');
      const mobileNav = mobilePanelEl?.querySelector('[data-testid="profile-section-tabbar"]');
      assert.ok(desktopPanelEl, 'Primary desktop profile panel must render');
      assert.ok(desktopNav, 'Section navigation must render inside primary profile panel');
      assert.ok(mobilePanelEl, 'Persistent smartphone phone panel must render alongside Preview');
      assert.ok(
        mobileNav,
        `Section navigation must render inside smartphone phone panel (text=${mobilePanelEl?.textContent?.slice(0, 160)})`
      );
      // Owner sees identical owner actions (Edit Profile & Share Profile) in BOTH Desktop & Mobile preview
      const desktopHasEditProfile = Array.from(desktopPanelEl!.querySelectorAll('button')).some(
        (b) => (b.textContent || '').trim() === 'Edit Profile'
      );
      const mobileHasEditProfile = Array.from(mobilePanelEl!.querySelectorAll('button')).some(
        (b) => (b.textContent || '').trim() === 'Edit Profile'
      );
      const mobileHasShareProfile = Array.from(mobilePanelEl!.querySelectorAll('button')).some(
        (b) => (b.textContent || '').trim() === 'Share Profile'
      );
      assert.ok(desktopHasEditProfile, 'Owner sees Edit Profile on Desktop view');
      assert.ok(mobileHasEditProfile, 'Owner sees Edit Profile on Mobile preview');
      assert.ok(mobileHasShareProfile, 'Owner sees Share Profile on Mobile preview');
      assert.strictEqual(
        Array.from(mobilePanelEl!.querySelectorAll('button')).filter((b) => (b.textContent || '').trim() === 'Connect').length,
        0,
        'Owner mobile preview must not downgrade to visitor Connect button in My Profile mode'
      );

      // Clicking Edit Profile INSIDE mobile preview opens full inline Edit mode INSIDE the mobile phone (synced live with desktop)
      const mobileHeroEditBtn = Array.from(mobilePanelEl!.querySelectorAll('button')).find(
        (b) => (b.textContent || '').trim() === 'Edit Profile'
      ) as HTMLButtonElement | undefined;
      assert.ok(mobileHeroEditBtn);
      await React.act(async () => {
        mobileHeroEditBtn!.click();
      });
      assert.strictEqual(container.querySelectorAll('[data-testid="profile-editor-view"]').length, 0, 'Separate ProfileEditorView must NOT replace profile card');
      assert.ok(container.querySelector('[data-testid="mobile-inline-edit-toolbar"]'), 'In-phone compact inline edit toolbar mounts');
      assert.strictEqual(
        container.querySelector('[data-testid="mobile-preview-card-shell"]')?.getAttribute('data-editing'),
        'true',
        'Mobile phone preview shell enters inline editing mode inside the phone frame'
      );
      assert.ok(container.querySelector('#profile-scroll-panel'), 'Desktop panel stays mounted and synchronized beside Phone Edit');
      assert.ok(container.querySelector('#mobile-profile-scroll-panel'), 'Mobile scroll panel remains inside phone during Phone Edit');
      await React.act(async () => {
        const cancelFromMobileEdit = Array.from(
          container.querySelector('[data-testid="mobile-inline-edit-toolbar"]')!.querySelectorAll('button')
        ).find((b) => b.textContent?.trim() === 'Cancel');
        cancelFromMobileEdit?.click();
      });
      assert.strictEqual(
        container.querySelector('[data-testid="mobile-preview-card-shell"]')?.getAttribute('data-editing'),
        'false',
        'Cancel inside phone returns cleanly to Mobile Preview'
      );

      // Clicking Share Profile INSIDE mobile preview opens Share workspace INSIDE the right-side phone
      const mobileShareTrigger = Array.from(
        container.querySelector('#mobile-profile-scroll-panel')!.querySelectorAll('button')
      ).find((b) => (b.textContent || '').trim() === 'Share Profile') as HTMLButtonElement | undefined;
      assert.ok(mobileShareTrigger, 'Share Profile button exists inside mobile preview');
      await React.act(async () => {
        mobileShareTrigger!.click();
        await new Promise((r) => setTimeout(r, 20));
      });
      assert.ok(
        container.querySelector('[data-testid="mobile-share-panel"] [data-testid="unified-share-workspace"]'),
        'Share workspace opens inside the right-side phone'
      );
      assert.strictEqual(
        container.querySelector('#mobile-profile-scroll-panel'),
        null,
        'Normal profile preview is replaced inside phone when Share opens inside phone'
      );
      await React.act(async () => {
        (container.querySelector('[data-testid="mobile-share-panel"] button[aria-label="Back to Profile"]') as HTMLButtonElement | null)?.click();
      });
      assert.strictEqual(
        container.querySelector('[data-testid="mobile-share-panel"]'),
        null,
        'Back inside phone Share closes phone Share view'
      );
      assert.ok(container.querySelector('#mobile-profile-scroll-panel'), 'Mobile profile preview restores after closing phone Share');

      // Owner Audience Controls (My Profile -> Public -> Connection -> My Profile) sync BOTH Desktop & Mobile
      const publicAudienceBtn = container.querySelector('[data-testid="audience-option-public"]') as HTMLButtonElement | null;
      const connectionAudienceBtn = container.querySelector('[data-testid="audience-option-connection"]') as HTMLButtonElement | null;
      const ownerAudienceBtn = container.querySelector('[data-testid="audience-option-owner"]') as HTMLButtonElement | null;
      assert.ok(publicAudienceBtn && connectionAudienceBtn && ownerAudienceBtn, 'Owner sees My Profile, Public, and Connection audience controls');
      await React.act(async () => {
        publicAudienceBtn!.click();
      });
      const desktopAfterPublic = container.querySelector('#profile-scroll-panel')!;
      const mobileAfterPublic = container.querySelector('#mobile-profile-scroll-panel')!;
      assert.ok(
        Array.from(desktopAfterPublic.querySelectorAll('button')).some((b) => (b.textContent || '').trim() === 'Connect') &&
        Array.from(mobileAfterPublic.querySelectorAll('button')).some((b) => (b.textContent || '').trim() === 'Connect'),
        'Selecting Public audience shows Connect action on both Desktop and Mobile'
      );
      assert.ok(
        Array.from(desktopAfterPublic.querySelectorAll('button')).some((b) => (b.textContent || '').trim() === 'Save Contact') &&
        Array.from(mobileAfterPublic.querySelectorAll('button')).some((b) => (b.textContent || '').trim() === 'Save Contact'),
        'Selecting Public audience shows Save Contact on both Desktop and Mobile'
      );
      assert.ok(
        Array.from(desktopAfterPublic.querySelectorAll('button')).some((b) => (b.textContent || '').includes('Share Details')) &&
        Array.from(mobileAfterPublic.querySelectorAll('button')).some((b) => (b.textContent || '').includes('Share Details')),
        'Selecting Public audience shows Share Details on both Desktop and Mobile'
      );
      assert.strictEqual(
        Array.from(mobileAfterPublic.querySelectorAll('button')).some((b) => (b.textContent || '').trim() === 'Edit Profile'),
        false,
        'Selecting Public audience hides owner Edit Profile in mobile preview'
      );

      // Interactive visitor modal actions work from inside Mobile preview (QR & Connect)
      const mobileQrBtn = mobileAfterPublic.querySelector('button[aria-label="QR Code"]') as HTMLButtonElement | null;
      assert.ok(mobileQrBtn, 'QR Code button exists inside mobile preview');
      await React.act(async () => {
        mobileQrBtn!.click();
      });
      assert.ok((container.textContent || '').includes('Download High-Resolution QR'), 'Clicking QR inside mobile preview opens QRFullscreenModal');
      const qrModalImgs = Array.from(container.querySelectorAll('img')).map((img) => img.getAttribute('src'));
      assert.ok(!qrModalImgs.some((s) => s === ''), 'QRFullscreenModal renders zero empty img src attributes');
      await React.act(async () => {
        (container.querySelector('button[aria-label="Close modal"]') as HTMLButtonElement | null)?.click();
      });

      const mobileConnectBtn = Array.from(mobileAfterPublic.querySelectorAll('button')).find(
        (b) => (b.textContent || '').trim() === 'Connect'
      ) as HTMLButtonElement | undefined;
      assert.ok(mobileConnectBtn);
      await React.act(async () => {
        mobileConnectBtn!.click();
      });
      assert.ok((container.textContent || '').includes('Leave your details to establish a direct connection'), 'Clicking Connect inside mobile preview opens ExchangeContactModal');
      await React.act(async () => {
        (container.querySelector('button[aria-label="Close modal"]') as HTMLButtonElement | null)?.click();
      });

      await React.act(async () => {
        connectionAudienceBtn!.click();
      });
      assert.ok(
        Array.from(container.querySelector('#profile-scroll-panel')!.querySelectorAll('button')).some((b) => (b.textContent || '').trim() === 'Connected') &&
        Array.from(container.querySelector('#mobile-profile-scroll-panel')!.querySelectorAll('button')).some((b) => (b.textContent || '').trim() === 'Connected'),
        'Selecting Connection audience reflects Connected state on both Desktop and Mobile'
      );
      await React.act(async () => {
        ownerAudienceBtn!.click();
      });
      assert.ok(
        Array.from(container.querySelector('#mobile-profile-scroll-panel')!.querySelectorAll('button')).some((b) => (b.textContent || '').trim() === 'Edit Profile'),
        'Returning to My Profile restores owner actions in Mobile preview'
      );
      assert.strictEqual(
        container.querySelectorAll('[data-testid="profile-section-tabbar"]').length,
        2,
        'Must render strictly one ProfileSectionTabBar per screen (Desktop + persistent Mobile frame)'
      );
      const previewRootEl = container.firstElementChild as HTMLElement | null;
      assert.ok(previewRootEl?.className.includes('h-[100dvh]'), 'Persistent dual-screen workspace manages viewport height cleanly');

      const refreshedDesktopPanel = container.querySelector('#profile-scroll-panel');
      const refreshedDesktopNav = refreshedDesktopPanel?.querySelector('[data-testid="profile-section-tabbar"]');
      const desktopHeroEl = refreshedDesktopPanel?.querySelector('#section-hero');
      const desktopAboutEl = refreshedDesktopPanel?.querySelector('#section-personalDetails');
      assert.ok(desktopHeroEl && desktopAboutEl && refreshedDesktopNav, 'Hero, TabBar, and Content Sections exist in DOM');
      assert.ok(
        Boolean(desktopHeroEl.compareDocumentPosition(refreshedDesktopNav) & 4), // DOCUMENT_POSITION_FOLLOWING
        'ProfileSectionTabBar must appear AFTER HeroSection action buttons'
      );
      assert.ok(
        Boolean(refreshedDesktopNav.compareDocumentPosition(desktopAboutEl) & 4),
        'ProfileSectionTabBar must appear BEFORE profile content sections'
      );
      const tabButtons = Array.from(refreshedDesktopNav.querySelectorAll('button[data-section-tab]')) as HTMLButtonElement[];
      assert.ok(tabButtons.length >= 4, 'Icon section buttons render');
      for (const tabBtn of tabButtons) {
        assert.ok(tabBtn.getAttribute('aria-label'), 'Each icon tab button requires aria-label');
        assert.ok(tabBtn.getAttribute('title'), 'Each icon tab button requires tooltip title');
        assert.strictEqual((tabBtn.textContent || '').trim(), '', 'Icon section tabs must not render visible text labels');
      }
      const aboutIconTab = refreshedDesktopNav.querySelector('button[data-section-tab="personalDetails"]') as HTMLButtonElement | null;
      assert.ok(aboutIconTab, 'About icon tab exists');
      await React.act(async () => {
        aboutIconTab!.click();
      });
      assert.strictEqual(aboutIconTab!.getAttribute('aria-current'), 'page', 'Clicking section icon updates active state');

      // Decorative background wallpaper renders BEHIND centered card without changing profile appearance theme
      await React.act(async () => {
        root.render(
          React.createElement(
            AppRouterContext.Provider,
            { value: mockAppRouter },
            React.createElement(
              ThemeProvider,
              null,
              React.createElement(PublicProfileClient, {
                key: 'aurora-wallpaper',
                initialProfile: {
                  ...clone(SAMPLE_PROFILE),
                  theme: 'editorial',
                  backgroundType: 'occasion',
                  activeBackgroundThemeId: 'aurora-borealis',
                },
                session: OWNER_USER,
                isOwner: true,
                initialIsEditing: false,
                initialIsSharing: false,
                userProfiles: [clone(SAMPLE_PROFILE)],
              })
            )
          )
        );
      });
      const occasionLayerEl = container.querySelector('[data-background-mode="occasion"]') as HTMLElement | null;
      const cardShellEl = container.querySelector('[data-testid="profile-card-shell"]') as HTMLElement | null;
      const scrollPanelWithBgEl = container.querySelector('#profile-scroll-panel') as HTMLElement | null;
      assert.ok(occasionLayerEl && cardShellEl && scrollPanelWithBgEl, 'Wallpaper layer and centered profile card shell render');
      assert.strictEqual(occasionLayerEl?.getAttribute('data-contained'), 'true', 'Wallpaper renders contained at outer page root');
      assert.strictEqual(cardShellEl?.contains(occasionLayerEl), false, 'Wallpaper sits behind card shell, not inside profile sections');
      assert.ok(scrollPanelWithBgEl?.className.includes('px-2.5'), 'Mobile viewport preserves outer spacing so wallpaper shows behind card');
      assert.ok(cardShellEl?.className.includes('bg-white'), 'Editorial white profile card keeps original white appearance over dark wallpaper');
      assert.ok(
        container.querySelector('#section-personalDetails section')?.className.includes('bg-white'),
        'Inner profile section surfaces retain editorial theme instead of becoming transparent'
      );

      // Dark profile appearance remains unchanged with image wallpaper
      await React.act(async () => {
        root.render(
          React.createElement(
            AppRouterContext.Provider,
            { value: mockAppRouter },
            React.createElement(
              ThemeProvider,
              null,
              React.createElement(PublicProfileClient, {
                key: 'dark-image-wallpaper',
                initialProfile: {
                  ...clone(SAMPLE_PROFILE),
                  theme: 'dark',
                  backgroundType: 'image',
                  customBackgroundImage: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1400&q=80',
                },
                session: OWNER_USER,
                isOwner: true,
                initialIsEditing: false,
                initialIsSharing: false,
                userProfiles: [clone(SAMPLE_PROFILE)],
              })
            )
          )
        );
      });
      assert.ok(container.querySelector('[data-background-mode="image"]'), 'Image wallpaper renders behind dark card');
      assert.ok(
        container.querySelector('[data-testid="profile-card-shell"]')?.className.includes('bg-[#121216]'),
        'Dark executive profile card preserves its original dark appearance'
      );

      // Owner Header Desktop / Mobile View Switcher constrains card to ~390px over wallpaper without adding a phone chassis
      const desktopToggle = container.querySelector('[data-testid="desktop-view-toggle"]') as HTMLButtonElement | null;
      const mobileToggle = container.querySelector('[data-testid="mobile-view-toggle"]') as HTMLButtonElement | null;
      assert.ok(desktopToggle && mobileToggle, 'Owner preview renders Desktop and Mobile view toggles in header');
      assert.strictEqual(desktopToggle?.getAttribute('aria-pressed'), 'true', 'Desktop view active initially');
      assert.strictEqual(mobileToggle?.getAttribute('aria-pressed'), 'false');
      assert.strictEqual(
        container.querySelector('[data-testid="profile-card-shell"]')?.getAttribute('data-view-mode'),
        'desktop'
      );

      await React.act(async () => {
        mobileToggle!.click();
      });
      const mobileCardShell = container.querySelector('[data-testid="profile-card-shell"]') as HTMLElement | null;
      assert.strictEqual(mobileToggle?.getAttribute('aria-pressed'), 'true', 'Mobile view toggle becomes active');
      assert.strictEqual(desktopToggle?.getAttribute('aria-pressed'), 'false');
      assert.strictEqual(mobileCardShell?.getAttribute('data-view-mode'), 'mobile');
      assert.ok(mobileCardShell?.className.includes('max-w-[390px]'), 'Mobile preview constrains card to ~390px centered layout');
      assert.ok(container.querySelector('[data-background-mode="image"]'), 'Wallpaper stays visible around mobile preview');
      assert.strictEqual(
        mobileCardShell?.querySelector('[data-view-mode="mobile"]')?.getAttribute('data-view-mode'),
        'mobile',
        'Single AvtiveDigitalCard adapts directly to mobile preview dimensions'
      );

      // Entering Edit while in Mobile view preserves mobile dimensions & returns to Mobile view on Done/Cancel!
      await React.act(async () => {
        mobileToggle!.click();
      });
      assert.strictEqual(
        container.querySelector('[data-testid="profile-card-shell"]')?.getAttribute('data-view-mode'),
        'mobile'
      );
      const mobileEditTrigger = container.querySelector('button[aria-label="Edit Profile"]') as HTMLButtonElement | null;
      assert.ok(mobileEditTrigger);
      await React.act(async () => {
        mobileEditTrigger!.click();
      });
      assert.strictEqual(dom.window.location.search, '?edit=true', 'Mobile preview enters inline edit mode');
      const cardShellDuringMobileEdit = container.querySelector('[data-testid="profile-card-shell"]') as HTMLElement | null;
      assert.strictEqual(cardShellDuringMobileEdit?.getAttribute('data-view-mode'), 'mobile', 'Entering Edit in Mobile mode preserves mobile viewMode');
      assert.strictEqual(cardShellDuringMobileEdit?.getAttribute('data-editing'), 'true', 'Profile card enters editing inside mobile width');
      assert.ok(cardShellDuringMobileEdit?.className.includes('max-w-[390px]'), 'Mobile width (390px) stays intact during inline Edit');
      await React.act(async () => {
        const doneInMobileEdit = Array.from(
          container.querySelector('[data-testid="inline-edit-toolbar"]')!.querySelectorAll('button')
        ).find((b) => b.textContent?.trim() === 'Done') as HTMLButtonElement | undefined;
        doneInMobileEdit?.click();
        for (let i = 0; i < 20 && dom.window.location.search !== ''; i++) {
          await new Promise((r) => setTimeout(r, 30));
        }
      });
      assert.strictEqual(
        container.querySelector('[data-testid="profile-card-shell"]')?.getAttribute('data-view-mode'),
        'mobile',
        'Exiting Edit via Done preserves selected Mobile preview mode'
      );
      await React.act(async () => {
        desktopToggle!.click();
      });
      assert.strictEqual(
        container.querySelector('[data-testid="profile-card-shell"]')?.getAttribute('data-view-mode'),
        'desktop',
        'Switching back restores Desktop View immediately'
      );

      // Company profile layout follows the same Hero -> Actions -> Section Nav -> Sections hierarchy
      await React.act(async () => {
        root.render(
          React.createElement(
            AppRouterContext.Provider,
            { value: mockAppRouter },
            React.createElement(
              ProfileEditorProvider,
              { initialProfile: { ...clone(SAMPLE_PROFILE), type: 'team', id: 'prof-company-ui', name: 'Acme Robotics' }, userProfiles: [] },
              React.createElement(AvtiveDigitalCard, {
                profile: { ...clone(SAMPLE_PROFILE), type: 'team', id: 'prof-company-ui', name: 'Acme Robotics' },
                canEdit: false,
                isEditing: false,
                isDark: false,
                onSaveContact: () => { },
                onOpenShare: () => { },
                onOpenConnect: () => { },
                onOpenQRModal: () => { },
                onOpenResumeModal: () => { },
                onSelectProject: () => { },
              })
            )
          )
        );
      });
      const companyNav = container.querySelector('[data-testid="profile-section-tabbar"]');
      const companyHero = container.querySelector('#section-hero');
      const companyFirstSection = container.querySelector('[data-section]');
      assert.ok(companyNav && companyHero && companyFirstSection, 'Company card renders Hero -> Section Nav -> Content');
      assert.ok(Boolean(companyHero.compareDocumentPosition(companyNav) & 4), 'Company section nav follows Hero actions');
      assert.ok(Boolean(companyNav.compareDocumentPosition(companyFirstSection) & 4), 'Company section nav precedes sections');

      // Restore full PublicProfileClient preview before switching Edit / Share modes
      await React.act(async () => {
        root.render(
          React.createElement(
            AppRouterContext.Provider,
            { value: mockAppRouter },
            React.createElement(
              ThemeProvider,
              null,
              React.createElement(PublicProfileClient, {
                initialProfile: clone(SAMPLE_PROFILE),
                session: OWNER_USER,
                isOwner: true,
                initialIsEditing: false,
                initialIsSharing: false,
                userProfiles: [clone(SAMPLE_PROFILE)],
              })
            )
          )
        );
      });

      // Switch Preview -> Inline Edit (keeps profile-card-shell, profile-scroll-panel, ProfileSectionTabBar, width, & live Smartphone Preview!)
      const editProfileBtn = container.querySelector('button[aria-label="Edit Profile"]') as HTMLButtonElement | null;
      assert.ok(editProfileBtn, 'Edit Profile button must exist in preview header');
      await React.act(async () => {
        editProfileBtn!.click();
      });
      assert.strictEqual(dom.window.location.search, '?edit=true', 'Clicking Edit updates URL query cleanly');
      assert.strictEqual(container.querySelectorAll('[data-testid="profile-editor-view"]').length, 0, 'Separate full-page editor must NOT replace profile card');
      assert.strictEqual(container.querySelectorAll('[data-testid="unified-share-workspace"]').length, 0, 'Edit and Share cannot overlap');
      assert.strictEqual(container.querySelector('[role="dialog"]'), null, 'No popup dialog on Edit');
      assert.ok(container.querySelector('[data-testid="inline-edit-toolbar"]'), 'Compact inline edit toolbar mounts');
      assert.ok(container.querySelector('#profile-scroll-panel'), 'Original profile scroll panel stays mounted during inline Edit');

      const editDesktopScreen = container.querySelector('[aria-label="Desktop Working Screen"]') as HTMLElement | null;
      const editMobileAside = container.querySelector('[aria-label="Mobile Working Screen"]') as HTMLElement | null;
      const editMobileScrollPanel = container.querySelector('#mobile-profile-scroll-panel') as HTMLElement | null;
      const editCardShell = container.querySelector('[data-testid="profile-card-shell"]') as HTMLElement | null;
      assert.ok(
        editDesktopScreen && editMobileAside && editMobileScrollPanel && editCardShell,
        'DualScreenWorkspace keeps profile-card-shell & smartphone preview chassis side-by-side during inline Edit'
      );
      assert.strictEqual(editCardShell.getAttribute('data-editing'), 'true', 'AvtiveDigitalCard enters editing mode inside profile-card-shell');
      assert.ok(editCardShell.className.includes('max-w-3xl'), 'Desktop profile width remains max-w-3xl during inline Edit');
      assert.ok(
        (editCardShell.textContent || '').includes('Zero-Color OS') ||
        Array.from(editCardShell.querySelectorAll('input, textarea')).some(
          (el) => ((el as HTMLInputElement | HTMLTextAreaElement).value || '').includes('Zero-Color OS')
        ),
        'Original profile content stays visible inside editable profile card'
      );
      assert.ok(
        (editMobileScrollPanel.textContent || '').includes('Zero-Color OS'),
        'Live smartphone preview renders current profile content alongside inline editor'
      );
      assert.strictEqual(
        editCardShell.querySelectorAll('[data-testid="profile-section-tabbar"]').length,
        1,
        'Section navigation remains mounted inside profile card during inline Edit'
      );
      assert.strictEqual(
        editMobileAside.querySelectorAll('[data-testid="profile-section-tabbar"]').length,
        1,
        'Smartphone preview renders strictly one ProfileSectionTabBar'
      );

      // Live unsaved inline Identity edits (Name + Headline) update smartphone preview immediately
      const setNativeInputValue = (el: HTMLInputElement, nextVal: string) => {
        const setter = Object.getOwnPropertyDescriptor(
          dom.window.HTMLInputElement.prototype,
          'value'
        )?.set;
        setter?.call(el, nextVal);
        el.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
      };
      const editorInputs = Array.from(editCardShell.querySelectorAll('input')) as HTMLInputElement[];
      const nameInput = editorInputs.find((i) => i.placeholder === 'Your Full Name') || null;
      const headlineInput =
        editorInputs.find((i) => (i.placeholder || '').includes('Building next-gen software')) || null;
      assert.ok(
        nameInput,
        `Inline identity name input must render in HeroSection (found: ${editorInputs.map((i) => i.placeholder).join(', ')})`
      );
      assert.ok(
        headlineInput,
        `Inline headline input must render in HeroSection (found: ${editorInputs.map((i) => i.placeholder).join(', ')})`
      );
      await React.act(async () => {
        setNativeInputValue(nameInput!, 'Elena Vance Live');
        setNativeInputValue(headlineInput!, 'Principal Systems Architect');
      });
      assert.ok(
        (editMobileScrollPanel.textContent || '').includes('Elena Vance Live'),
        'Unsaved inline name change immediately appears in mobile phone preview'
      );
      assert.ok(
        (editMobileScrollPanel.textContent || '').includes('Principal Systems Architect'),
        'Unsaved inline headline change immediately appears in mobile phone preview'
      );

      // Inline Theme change immediately updates smartphone preview data-theme
      const darkThemeBtn = Array.from(editCardShell.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Dark Executive'
      );
      assert.ok(darkThemeBtn, 'Dark Executive theme option exists inline in HeroSection');
      await React.act(async () => {
        darkThemeBtn!.click();
      });
      assert.ok(
        editMobileScrollPanel.querySelector('[data-theme="dark"]'),
        'Selecting an inline profile theme updates mobile preview theme immediately'
      );

      // Inline Connection & Public Permissions control updates fieldPrivacy cleanly
      const permsToggleBtn = Array.from(editCardShell.querySelectorAll('button')).find((b) =>
        (b.textContent || '').includes('Connection & Public Permissions')
      );
      assert.ok(permsToggleBtn, 'Inline audience/connection permissions toggle exists');
      await React.act(async () => {
        permsToggleBtn!.click();
      });
      const emailPermSelect = editCardShell.querySelector(
        'select[aria-label="Audience permission for Email Address"]'
      ) as HTMLSelectElement | null;
      assert.ok(emailPermSelect, 'Email audience permission dropdown renders inline');

      // Inline Background selection immediately updates outer wallpaper & smartphone preview background layer
      const editChangeBgBtn = Array.from(editCardShell.querySelectorAll('button')).find((b) =>
        (b.textContent || '').includes('Change background')
      );
      assert.ok(editChangeBgBtn, 'Change background button renders inline inside profile card');
      await React.act(async () => {
        editChangeBgBtn!.click();
      });
      const imageTabBtn = Array.from(editCardShell.querySelectorAll('[role="tab"]')).find((b) =>
        (b.textContent || '').includes('Image')
      ) as HTMLButtonElement | undefined;
      assert.ok(imageTabBtn, 'Image background tab exists inline');
      await React.act(async () => {
        imageTabBtn!.click();
      });
      const curatedImgBtn = Array.from(editCardShell.querySelectorAll('button')).find((b) =>
        (b.textContent || '').includes('Obsidian Architecture')
      );
      assert.ok(curatedImgBtn, 'Curated background image preset exists inline');
      await React.act(async () => {
        curatedImgBtn!.click();
      });
      assert.ok(
        editMobileAside.querySelector('[data-background-mode="image"]'),
        'Selecting a background renders wallpaper live inside smartphone preview frame'
      );

      // Inline Section Visibility Toggle (Hide & Show) updates smartphone preview immediately
      const hideSkillsBtn = editCardShell.querySelector(
        'button[aria-label="Hide Skills"]'
      ) as HTMLButtonElement | null;
      assert.ok(hideSkillsBtn, 'Hide Skills button exists inline in Skills section header');
      await React.act(async () => {
        hideSkillsBtn!.click();
      });
      assert.strictEqual(
        editMobileScrollPanel.querySelector('[data-section="skills"]'),
        null,
        'Hiding a section removes it immediately from live smartphone preview'
      );
      const showSkillsBtn = editCardShell.querySelector(
        'button[aria-label="Show Skills"]'
      ) as HTMLButtonElement | null;
      assert.ok(showSkillsBtn, 'Show Skills button appears inline when hidden');
      await React.act(async () => {
        showSkillsBtn!.click();
      });
      assert.ok(
        editMobileScrollPanel.querySelector('[data-section="skills"]'),
        'Unhiding a section restores it immediately inside live smartphone preview'
      );

      // Inline Section Options dropdown works
      const aboutOptionsBtn = editCardShell.querySelector(
        'button[aria-label="About options"]'
      ) as HTMLButtonElement | null;
      assert.ok(aboutOptionsBtn, 'Section options dropdown button exists inline');
      await React.act(async () => {
        aboutOptionsBtn!.click();
      });
      assert.ok(
        Array.from(editCardShell.querySelectorAll('button')).some((b) => (b.textContent || '').trim() === 'Collapse section'),
        'Section options dropdown menu renders inline actions'
      );

      // Inline Section Reorder updates section DOM order in smartphone preview immediately
      const aboutSecBefore = editMobileScrollPanel.querySelector('[data-section="personalDetails"]');
      const contactSecBefore = editMobileScrollPanel.querySelector('[data-section="contactInfo"]');
      assert.ok(aboutSecBefore && contactSecBefore, 'About and Contact Info sections render in mobile preview');
      assert.ok(
        Boolean(aboutSecBefore.compareDocumentPosition(contactSecBefore) & 4),
        'Initially About precedes Contact Info in mobile preview'
      );
      const moveAboutDownBtn = editCardShell.querySelector(
        'button[aria-label="Move About down"]'
      ) as HTMLButtonElement | null;
      assert.ok(moveAboutDownBtn, 'Move About down button exists inline');
      await React.act(async () => {
        moveAboutDownBtn!.click();
      });
      const aboutSecAfter = editMobileScrollPanel.querySelector('[data-section="personalDetails"]');
      const contactSecAfter = editMobileScrollPanel.querySelector('[data-section="contactInfo"]');
      assert.ok(aboutSecAfter && contactSecAfter, 'Sections remain present after reorder');
      assert.ok(
        Boolean(contactSecAfter.compareDocumentPosition(aboutSecAfter) & 4),
        'Moving About down immediately reorders Contact Info before About in smartphone preview'
      );

      // Inline Add Custom Section creates custom section directly inside profile card & smartphone preview
      const addCustomSecBtn = Array.from(editCardShell.querySelectorAll('button')).find((b) =>
        (b.textContent || '').includes('Add Custom Section')
      );
      assert.ok(addCustomSecBtn, 'Add Custom Section button renders inline');
      await React.act(async () => {
        addCustomSecBtn!.click();
      });
      const customSecTitleInp = Array.from(editCardShell.querySelectorAll('input')).find((i) =>
        (i.placeholder || '').includes('Speaking Engagements')
      ) as HTMLInputElement | undefined;
      assert.ok(customSecTitleInp);
      await React.act(async () => {
        setNativeInputValue(customSecTitleInp!, 'Keynote Talks');
      });
      const createCustomSecBtn = Array.from(editCardShell.querySelectorAll('button')).find((b) =>
        (b.textContent || '').trim() === 'Create'
      );
      await React.act(async () => {
        createCustomSecBtn!.click();
      });
      assert.ok(
        (editMobileScrollPanel.textContent || '').includes('Keynote Talks'),
        'Creating an inline custom section appears immediately in smartphone preview'
      );

      // Responsive < xl Preview <-> Back to Editor switching preserves edits and URL without navigation
      const mobilePreviewToggleBtn = container.querySelector(
        '[data-testid="edit-mobile-preview-toggle"]'
      ) as HTMLButtonElement | null;
      assert.ok(mobilePreviewToggleBtn, 'Responsive Preview toggle exists in inline editing toolbar');
      await React.act(async () => {
        mobilePreviewToggleBtn!.click();
      });
      assert.strictEqual(dom.window.location.search, '?edit=true', 'Responsive preview switch must not alter URL or leave edit mode');
      assert.ok(
        editDesktopScreen.className.includes('hidden xl:flex'),
        'Responsive switch hides desktop profile pane on < xl screens while keeping it mounted'
      );
      assert.ok(
        !editMobileAside.className.includes('hidden xl:flex') && editMobileAside.className.includes('flex'),
        'Responsive switch reveals smartphone preview pane on < xl screens'
      );
      const backToEditorBtn = editMobileAside.querySelector('button[aria-label="Back to Editor"]') as HTMLButtonElement | null;
      assert.ok(backToEditorBtn, 'Back to Editor button exists on smartphone preview pane');
      await React.act(async () => {
        backToEditorBtn!.click();
      });
      assert.ok(
        !editDesktopScreen.className.includes('hidden xl:flex'),
        'Back to Editor restores inline editable profile pane'
      );
      assert.strictEqual(
        (editCardShell.querySelector('input[placeholder="Your Full Name"]') as HTMLInputElement | null)?.value,
        'Elena Vance Live',
        'Switching between Inline Editor and Preview preserves unsaved edits'
      );

      // Exit first multi-step live-sync Edit session cleanly -> return to Preview with Smartphone Frame persistent
      const toolbarScope = container.querySelector('[data-testid="inline-edit-toolbar"]')!;
      const pageCancelBtn = Array.from(toolbarScope.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Cancel'
      );
      assert.ok(pageCancelBtn, 'Inline editing toolbar Cancel button must render');
      await React.act(async () => {
        pageCancelBtn!.click();
      });
      const editDiscardBtn = Array.from(toolbarScope.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Discard'
      );
      if (editDiscardBtn) {
        await React.act(async () => {
          editDiscardBtn.click();
        });
      }
      assert.strictEqual(dom.window.location.search, '', 'Cancel returns to clean profile URL');
      assert.strictEqual(container.querySelectorAll('[data-testid="inline-edit-toolbar"]').length, 0, 'Inline edit toolbar closes on return');
      assert.ok(container.querySelector('#profile-scroll-panel'), 'Desktop Preview panel remains mounted on Cancel');
      assert.strictEqual(
        container.querySelector('[data-testid="profile-card-shell"]')?.getAttribute('data-editing'),
        'false',
        'Profile card exits editing mode cleanly on Cancel'
      );
      assert.ok(container.querySelector('#mobile-profile-scroll-panel'), 'Persistent Smartphone Frame remains mounted on return to Preview');
      assert.ok((container.textContent || '').includes('Zero-Color OS'), 'Preview restores on Cancel');

      // Dedicated Cancel/Discard check with fresh unsaved edit (before debounce autosave fires)
      collections.profiles.splice(0, collections.profiles.length, clone(SAMPLE_PROFILE));
      dom.window.localStorage.clear();
      await React.act(async () => {
        root.render(
          React.createElement(
            AppRouterContext.Provider,
            { value: mockAppRouter },
            React.createElement(
              ThemeProvider,
              null,
              React.createElement(PublicProfileClient, {
                key: 'cancel-discard-fresh',
                initialProfile: clone(SAMPLE_PROFILE),
                session: OWNER_USER,
                isOwner: true,
                initialIsEditing: false,
                initialIsSharing: false,
                userProfiles: [clone(SAMPLE_PROFILE)],
              })
            )
          )
        );
      });
      const freshEditBtn = container.querySelector('button[aria-label="Edit Profile"]') as HTMLButtonElement | null;
      assert.ok(freshEditBtn);
      await React.act(async () => {
        freshEditBtn!.click();
      });
      const freshNameInp = Array.from(
        container.querySelector('[data-testid="profile-card-shell"]')!.querySelectorAll('input')
      ).find((i) => i.placeholder === 'Your Full Name') as HTMLInputElement | undefined;
      assert.ok(freshNameInp);
      React.act(() => {
        setNativeInputValue(freshNameInp!, 'Elena Vance Discarded');
      });
      assert.ok(
        (container.querySelector('#mobile-profile-scroll-panel')!.textContent || '').includes('Elena Vance Discarded'),
        'Unsaved change reflects in smartphone frame prior to Discard'
      );
      const freshToolbar = container.querySelector('[data-testid="inline-edit-toolbar"]')!;
      const freshCancelBtn = Array.from(freshToolbar.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Cancel'
      );
      React.act(() => {
        freshCancelBtn!.click();
      });
      const freshDiscardBtn = Array.from(freshToolbar.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Discard'
      );
      assert.ok(freshDiscardBtn, 'Unsaved edits trigger Discard confirmation before exiting');
      React.act(() => {
        freshDiscardBtn!.click();
      });
      assert.ok(!(container.textContent || '').includes('Elena Vance Discarded'), 'Discarded unsaved name does not remain in Preview or Phone');
      assert.ok((container.querySelector('#mobile-profile-scroll-panel')!.textContent || '').includes('Elena Vance'), 'Original profile name restored in Phone after Discard');

      // Clicking Hero CTA Edit Profile button OR dispatching avtive_open_edit_mode also switches strictly inline
      const desktopPreviewScope = container.querySelector('[aria-label="Desktop Working Screen"]')!;
      const heroEditBtn = Array.from(desktopPreviewScope.querySelectorAll('button')).find(
        (b) => (b.textContent || '').trim() === 'Edit Profile'
      ) as HTMLButtonElement | undefined;
      assert.ok(heroEditBtn, 'Hero section Edit Profile button exists in preview');
      await React.act(async () => {
        heroEditBtn!.click();
      });
      assert.strictEqual(dom.window.location.search, '?edit=true', 'Hero Edit Profile updates URL query in-page');
      assert.strictEqual(
        container.querySelector('[data-testid="profile-card-shell"]')?.getAttribute('data-editing'),
        'true',
        'Hero Edit Profile activates inline editing on original profile card'
      );
      assert.ok(container.querySelector('[data-testid="mobile-view-toggle"]'), 'Header Desktop/Mobile switcher stays available during Edit');

      // Save edits with Background wallpaper -> Returning to Preview keeps BOTH Smartphone Frame and Wallpaper persistent!
      const saveEditNameInp = Array.from(
        container.querySelector('[data-testid="profile-card-shell"]')!.querySelectorAll('input')
      ).find((i) => i.placeholder === 'Your Full Name') as HTMLInputElement | undefined;
      assert.ok(saveEditNameInp);
      await React.act(async () => {
        setNativeInputValue(saveEditNameInp!, 'Elena Vance Saved');
      });
      const saveChangeBgBtn = Array.from(
        container.querySelector('[data-testid="profile-card-shell"]')!.querySelectorAll('button')
      ).find((b) => (b.textContent || '').includes('Change background'));
      await React.act(async () => {
        saveChangeBgBtn!.click();
      });
      const saveImgTab = Array.from(
        container.querySelector('[data-testid="profile-card-shell"]')!.querySelectorAll('[role="tab"]')
      ).find((b) => (b.textContent || '').includes('Image')) as HTMLButtonElement | undefined;
      await React.act(async () => {
        saveImgTab!.click();
      });
      const saveObsidianPreset = Array.from(
        container.querySelector('[data-testid="profile-card-shell"]')!.querySelectorAll('button')
      ).find((b) => (b.textContent || '').includes('Obsidian Architecture'));
      await React.act(async () => {
        saveObsidianPreset!.click();
      });
      const editorDoneBtn = Array.from(
        container.querySelector('[data-testid="inline-edit-toolbar"]')!.querySelectorAll('button')
      ).find((b) => b.textContent?.trim() === 'Done') as HTMLButtonElement | undefined;
      assert.ok(editorDoneBtn, 'Done button exists in inline edit toolbar');
      await React.act(async () => {
        editorDoneBtn!.click();
        for (let i = 0; i < 30 && dom.window.location.search !== ''; i++) {
          await new Promise((r) => setTimeout(r, 50));
        }
      });
      assert.strictEqual(dom.window.location.search, '', 'Saving via Done returns to clean Preview URL');
      assert.ok(container.querySelector('#profile-scroll-panel'), 'Desktop Preview mounts after saving edits');
      assert.ok(container.querySelector('#mobile-profile-scroll-panel'), 'Smartphone Frame remains visible after saving edits');
      assert.ok(container.querySelector('[data-testid="mobile-view-toggle"]'), 'Header Desktop/Mobile switcher stays visible after saving edits');
      assert.ok(container.querySelector('[data-background-mode="image"]'), 'Selected background wallpaper stays visible after saving edits');
      assert.ok((container.querySelector('#mobile-profile-scroll-panel')!.textContent || '').includes('Elena Vance Saved'), 'Smartphone Preview displays saved name');

      // Re-open Edit via avtive_open_edit_mode & Cancel
      await React.act(async () => {
        dom.window.dispatchEvent(new dom.window.CustomEvent('avtive_open_edit_mode'));
      });
      assert.strictEqual(dom.window.location.search, '?edit=true', 'avtive_open_edit_mode opens inline editing without navigation');
      assert.strictEqual(
        container.querySelector('[data-testid="profile-card-shell"]')?.getAttribute('data-editing'),
        'true'
      );
      await React.act(async () => {
        const cancelThirdBtn = Array.from(container.querySelector('[data-testid="inline-edit-toolbar"]')!.querySelectorAll('button')).find(
          (b) => b.textContent?.trim() === 'Cancel'
        );
        cancelThirdBtn?.click();
      });
      const discardThirdBtn = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Discard'
      );
      if (discardThirdBtn) {
        await React.act(async () => {
          discardThirdBtn.click();
        });
      }
      assert.strictEqual(dom.window.location.search, '', 'Exiting second Edit clears URL query cleanly');

      // Switch Preview -> Share (keeps Smartphone Preview, Background Wallpaper & Header Desktop/Mobile Switcher mounted!)
      await new Promise((r) => setTimeout(r, 30));
      const occasionProfileForShare: ProfileData = {
        ...clone(SAMPLE_PROFILE),
        backgroundType: 'occasion',
        activeBackgroundThemeId: 'aurora-borealis',
      };
      collections.profiles.splice(0, collections.profiles.length, clone(occasionProfileForShare));
      dom.window.localStorage.clear();
      const secondProfileForShare: ProfileData = {
        ...clone(SAMPLE_PROFILE),
        id: 'prof-phase2-team',
        slug: 'phase2-team',
        name: 'Monolith Team Pass',
        profileName: 'Team Workspace',
        type: 'team',
        designation: 'Engineering Org',
      };
      await React.act(async () => {
        root.render(
          React.createElement(
            AppRouterContext.Provider,
            { value: mockAppRouter },
            React.createElement(
              ThemeProvider,
              null,
              React.createElement(PublicProfileClient, {
                key: 'persistent-share-test',
                initialProfile: clone(occasionProfileForShare),
                session: OWNER_USER,
                isOwner: true,
                initialIsEditing: false,
                initialIsSharing: false,
                userProfiles: [clone(occasionProfileForShare), secondProfileForShare],
              })
            )
          )
        );
      });
      const shareProfileBtn = container.querySelector('button[aria-label="Share Profile"]') as HTMLButtonElement | null;
      assert.ok(shareProfileBtn, 'Share Profile button must exist in preview header');
      await React.act(async () => {
        shareProfileBtn!.click();
        await new Promise((r) => setTimeout(r, 40));
      });
      assert.strictEqual(dom.window.location.search, '?share=true', 'Clicking Share updates URL query cleanly');
      assert.strictEqual(container.querySelectorAll('[data-testid="unified-share-workspace"]').length, 1, 'Exactly one in-page share workspace mounts');
      assert.strictEqual(container.querySelectorAll('[data-testid="profile-editor-view"]').length, 0);
      assert.strictEqual(container.querySelector('[role="dialog"]'), null, 'No popup dialog on Share');
      assert.ok(container.querySelector('[data-background-mode="occasion"]'), 'Desktop background wallpaper remains visible during Share');
      assert.ok(container.querySelector('[data-testid="mobile-view-toggle"]'), 'Desktop/Mobile switcher stays visible during Share');

      const sharePhonePanel = container.querySelector('#mobile-profile-scroll-panel') as HTMLElement | null;
      assert.ok(sharePhonePanel, 'Smartphone Preview stays visible alongside Share workspace');
      assert.ok((sharePhonePanel.textContent || '').includes('elena@avtive.test'), 'Share phone preview shows default selected email');

      // Toggling a Share field checkbox updates smartphone preview immediately
      const toggleEmailSwitch = container.querySelector('button[role="switch"][aria-label="Toggle Email Address"]') as HTMLButtonElement | null;
      assert.ok(toggleEmailSwitch, 'Email share toggle exists in UnifiedShareWorkspace');
      await React.act(async () => {
        toggleEmailSwitch!.click();
      });
      assert.ok(
        !(sharePhonePanel.textContent || '').includes('elena@avtive.test'),
        'Unchecking Email in Share workspace removes email from synchronized Smartphone Preview'
      );

      // Toggling Mobile / Desktop in HeaderNav during Share switches panes cleanly without resetting Share selections
      const headerMobileToggleShare = container.querySelector('[data-testid="mobile-view-toggle"]') as HTMLButtonElement | null;
      const headerDesktopToggleShare = container.querySelector('[data-testid="desktop-view-toggle"]') as HTMLButtonElement | null;
      await React.act(async () => {
        headerMobileToggleShare!.click();
      });
      assert.strictEqual(dom.window.location.search, '?share=true', 'Header Mobile toggle keeps user inside Share mode');
      await React.act(async () => {
        headerDesktopToggleShare!.click();
      });
      assert.strictEqual(
        (container.querySelector('button[role="switch"][aria-label="Toggle Email Address"]'))?.getAttribute('aria-checked'),
        'false',
        'Switching Desktop/Mobile during Share preserves unchecked share selection'
      );

      // Switching profile inside UnifiedShareWorkspace updates synchronized Smartphone Preview immediately
      const switchProfileBtnShare = Array.from(
        container.querySelector('[data-testid="unified-share-workspace"]')!.querySelectorAll('div, button')
      ).find((el) => (el.textContent || '').includes('Switch') && el.className.includes('cursor-pointer')) as HTMLElement | undefined;
      if (switchProfileBtnShare) {
        await React.act(async () => {
          switchProfileBtnShare.click();
        });
        const teamChoiceBtn = Array.from(
          container.querySelector('[data-testid="unified-share-workspace"]')!.querySelectorAll('button')
        ).find((b) => (b.textContent || '').includes('Team Workspace'));
        if (teamChoiceBtn) {
          await React.act(async () => {
            teamChoiceBtn.click();
          });
          assert.ok(
            (container.querySelector('#mobile-profile-scroll-panel')!.textContent || '').includes('Monolith Team Pass'),
            'Switching profile inside Share workspace immediately updates Smartphone Preview to newly selected profile'
          );
        }
      }

      // Close Share -> Preview (without losing phone preview or background)
      const backShareBtn = container.querySelector('button[aria-label="Back to Profile"]') as HTMLButtonElement | null;
      assert.ok(backShareBtn, 'Back button must exist inside in-page share workspace');
      await React.act(async () => {
        backShareBtn!.click();
      });
      assert.strictEqual(dom.window.location.search, '', 'Closing share returns to clean profile URL');
      assert.strictEqual(container.querySelectorAll('[data-testid="unified-share-workspace"]').length, 0);
      assert.ok(container.querySelector('#profile-scroll-panel'), 'Desktop Preview restores after closing share');
      assert.ok(container.querySelector('#mobile-profile-scroll-panel'), 'Smartphone Frame stays mounted after closing share');
      assert.ok(container.querySelector('[data-background-mode="occasion"]'), 'Background wallpaper remains visible after closing share');
      assert.ok((container.textContent || '').includes('Zero-Color OS'), 'Preview restores after closing share');

      // Popstate Browser Back / Forward sync check
      await React.act(async () => {
        dom.window.history.replaceState(null, '', '/profile/phase2-tester?edit=true');
        dom.window.dispatchEvent(new dom.window.PopStateEvent('popstate'));
      });
      assert.strictEqual(
        container.querySelector('[data-testid="profile-card-shell"]')?.getAttribute('data-editing'),
        'true',
        'Popstate opens inline edit mode inside original profile card'
      );
      assert.ok(container.querySelector('#mobile-profile-scroll-panel'), 'Smartphone Frame remains visible across popstate Edit');
      await React.act(async () => {
        dom.window.history.replaceState(null, '', '/profile/phase2-tester');
        dom.window.dispatchEvent(new dom.window.PopStateEvent('popstate'));
      });
      assert.strictEqual(
        container.querySelector('[data-testid="profile-card-shell"]')?.getAttribute('data-editing'),
        'false',
        'Popstate exits back to preview'
      );
      assert.ok(container.querySelector('#mobile-profile-scroll-panel'), 'Smartphone Frame remains visible after popstate back to preview');

      // Mobile view preserved & unconstrained-free across Edit <-> Desktop/Mobile & Share <-> Desktop/Mobile roundtrips
      await React.act(async () => {
        (container.querySelector('[data-testid="mobile-view-toggle"]') as HTMLButtonElement | null)?.click();
      });
      assert.strictEqual(
        container.querySelector('[data-testid="profile-card-shell"]')?.getAttribute('data-view-mode'),
        'mobile'
      );
      await React.act(async () => {
        (container.querySelector('button[aria-label="Edit Profile"]') as HTMLButtonElement | null)?.click();
      });
      const mobileEditSection = container.querySelector('section[aria-label="Desktop Working Screen"]')!;
      assert.ok(
        !mobileEditSection.className.includes('hidden xl:flex'),
        'Mobile Edit stays visible inside working canvas on < xl viewports'
      );
      assert.strictEqual(
        container.querySelector('[data-testid="profile-card-shell"]')?.getAttribute('data-view-mode'),
        'mobile'
      );
      const mobileEditNameInput = container
        .querySelector('[data-testid="profile-card-shell"]')!
        .querySelector('input[placeholder="Your Full Name"]') as HTMLInputElement | null;
      assert.ok(mobileEditNameInput, 'Name input renders inside Mobile Edit view');
      await React.act(async () => {
        setNativeInputValue(mobileEditNameInput!, 'Elena Mobile Draft');
      });
      await React.act(async () => {
        (container.querySelector('[data-testid="desktop-view-toggle"]') as HTMLButtonElement | null)?.click();
      });
      assert.strictEqual(
        container.querySelector('[data-testid="profile-card-shell"]')?.getAttribute('data-view-mode'),
        'desktop'
      );
      assert.strictEqual(
        (
          container
            .querySelector('[data-testid="profile-card-shell"]')!
            .querySelector('input[placeholder="Your Full Name"]') as HTMLInputElement | null
        )?.value,
        'Elena Mobile Draft',
        'Switching Mobile -> Desktop during Edit preserves unsaved draft'
      );
      await React.act(async () => {
        (container.querySelector('[data-testid="mobile-view-toggle"]') as HTMLButtonElement | null)?.click();
      });
      assert.strictEqual(
        (
          container
            .querySelector('[data-testid="profile-card-shell"]')!
            .querySelector('input[placeholder="Your Full Name"]') as HTMLInputElement | null
        )?.value,
        'Elena Mobile Draft',
        'Switching Desktop -> Mobile during Edit preserves unsaved draft inside 390px canvas'
      );
      await React.act(async () => {
        const cancelMobileEditBtn = Array.from(
          container.querySelector('[data-testid="inline-edit-toolbar"]')!.querySelectorAll('button')
        ).find((b) => b.textContent?.trim() === 'Cancel');
        cancelMobileEditBtn?.click();
      });
      await React.act(async () => {
        const discardMobileEditBtn = Array.from(
          container.querySelector('[data-testid="inline-edit-toolbar"]')!.querySelectorAll('button')
        ).find((b) => b.textContent?.trim() === 'Discard');
        discardMobileEditBtn?.click();
      });
      assert.strictEqual(
        container.querySelector('[data-testid="profile-card-shell"]')?.getAttribute('data-view-mode'),
        'mobile',
        'Exiting Edit restores selected Mobile viewport mode'
      );

      await React.act(async () => {
        (container.querySelector('button[aria-label="Share Profile"]') as HTMLButtonElement | null)?.click();
      });
      const mobileShareSection = container.querySelector('section[aria-label="Desktop Working Screen"]')!;
      const mobileShareShell = container.querySelector('[data-testid="share-card-shell"]') as HTMLElement | null;
      assert.ok(container.querySelector('[data-testid="unified-share-workspace"]'), 'Mobile Share opens UnifiedShareWorkspace');
      assert.ok(!mobileShareSection.className.includes('hidden xl:flex'), 'Mobile Share workspace stays visible on < xl viewports');
      assert.strictEqual(mobileShareShell?.getAttribute('data-view-mode'), 'mobile', 'Share shell adopts mobile viewport mode');
      assert.ok(mobileShareShell?.className.includes('max-w-[390px]'), 'Mobile Share constrains workspace to ~390px canvas');

      const emailToggleInMobileShare = container.querySelector('button[role="switch"][aria-label="Toggle Email Address"]') as HTMLButtonElement | null;
      assert.ok(emailToggleInMobileShare);
      const initialEmailChecked = emailToggleInMobileShare!.getAttribute('aria-checked');
      const expectedEmailChecked = initialEmailChecked === 'true' ? 'false' : 'true';
      await React.act(async () => {
        emailToggleInMobileShare!.click();
      });
      assert.strictEqual(
        container.querySelector('button[role="switch"][aria-label="Toggle Email Address"]')?.getAttribute('aria-checked'),
        expectedEmailChecked,
        'Toggling field in Mobile Share updates switch state immediately'
      );
      const linksTabInMobileShare = Array.from(
        container.querySelector('[data-testid="unified-share-workspace"]')!.querySelectorAll('button')
      ).find((b) => (b.textContent || '').trim() === 'Shared Links') as HTMLButtonElement | undefined;
      assert.ok(linksTabInMobileShare, 'Shared Links tab renders in Mobile Share');
      await React.act(async () => {
        linksTabInMobileShare!.click();
      });
      assert.ok((container.textContent || '').includes('No share links yet') || (container.textContent || '').includes('Loading shared links'), 'Shared Links content opens inside Mobile Share');

      await React.act(async () => {
        (container.querySelector('[data-testid="desktop-view-toggle"]') as HTMLButtonElement | null)?.click();
      });
      assert.strictEqual(container.querySelector('[data-testid="share-card-shell"]')?.getAttribute('data-view-mode'), 'desktop');
      assert.ok(
        Array.from(container.querySelector('[data-testid="unified-share-workspace"]')!.querySelectorAll('button'))
          .find((b) => (b.textContent || '').trim() === 'Shared Links')?.className.includes('bg-black'),
        'Switching Mobile -> Desktop during Share preserves active Shared Links tab'
      );
      await React.act(async () => {
        (container.querySelector('[data-testid="mobile-view-toggle"]') as HTMLButtonElement | null)?.click();
      });
      assert.strictEqual(container.querySelector('[data-testid="share-card-shell"]')?.getAttribute('data-view-mode'), 'mobile');
      const shareTabBackInMobile = Array.from(
        container.querySelector('[data-testid="unified-share-workspace"]')!.querySelectorAll('button')
      ).find((b) => (b.textContent || '').trim() === 'Share') as HTMLButtonElement | undefined;
      await React.act(async () => {
        shareTabBackInMobile!.click();
      });
      assert.strictEqual(
        container.querySelector('button[role="switch"][aria-label="Toggle Email Address"]')?.getAttribute('aria-checked'),
        expectedEmailChecked,
        'Switching Share viewport preserves modified field selection'
      );

      await React.act(async () => {
        (container.querySelector('button[aria-label="Back to Profile"]') as HTMLButtonElement | null)?.click();
      });
      assert.strictEqual(
        container.querySelector('[data-testid="profile-card-shell"]')?.getAttribute('data-view-mode'),
        'mobile',
        'Closing Share restores previously selected Mobile viewport mode'
      );
      await React.act(async () => {
        (container.querySelector('[data-testid="desktop-view-toggle"]') as HTMLButtonElement | null)?.click();
      });

      // Empty avatar renders without passing "" to any <img> src across Hero, NFCCardPreview & QR modal
      const emptyAvatarTeamOwner: ProfileData = {
        ...clone(SAMPLE_PROFILE),
        id: 'prof-empty-team-owner',
        slug: 'empty-team-owner',
        type: 'team',
        name: 'Team Nova',
        avatar: '',
        teamMembers: [
          { id: 'm1', profileId: 'member-one', name: 'Sam Lee', role: 'Lead', avatar: '', status: 'ACTIVE' }
        ],
      };
      dom.window.history.replaceState(null, '', '/profile/empty-team-owner');
      await React.act(async () => {
        root.render(
          React.createElement(
            AppRouterContext.Provider,
            { value: mockAppRouter },
            React.createElement(
              ThemeProvider,
              null,
              React.createElement(PublicProfileClient, {
                key: 'empty-avatar-team-owner',
                initialProfile: emptyAvatarTeamOwner,
                session: OWNER_USER,
                isOwner: true,
                initialIsEditing: false,
                initialIsSharing: false,
                userProfiles: [emptyAvatarTeamOwner],
              })
            )
          )
        );
      });
      const allImgsEmptyCheck = Array.from(container.querySelectorAll('img')).map((i) => i.getAttribute('src'));
      assert.ok(!allImgsEmptyCheck.some((s) => s === ''), 'Zero <img> elements receive empty src="" when profile/member avatars are empty');
      const teamMobilePanel = container.querySelector('#mobile-profile-scroll-panel')!;
      const teamDesktopPanel = container.querySelector('#profile-scroll-panel')!;
      assert.ok(
        Array.from(teamDesktopPanel.querySelectorAll('button')).some((b) => (b.textContent || '').trim() === 'Edit Company') &&
        Array.from(teamMobilePanel.querySelectorAll('button')).some((b) => (b.textContent || '').trim() === 'Edit Company') &&
        Array.from(teamMobilePanel.querySelectorAll('button')).some((b) => (b.textContent || '').trim() === 'Manage Team'),
        'Team profile owner sees Edit Company, Manage Team, and Share in both Desktop and Mobile views'
      );

      // Non-owner visitor Share keeps dual-screen workspace cleanly without modal overlay
      dom.window.history.replaceState(null, '', '/profile/phase2-tester');
      await React.act(async () => {
        root.render(
          React.createElement(
            AppRouterContext.Provider,
            { value: mockAppRouter },
            React.createElement(
              ThemeProvider,
              null,
              React.createElement(PublicProfileClient, {
                initialProfile: clone(SAMPLE_PROFILE),
                session: null,
                isOwner: false,
                initialIsEditing: false,
                initialIsSharing: false,
                userProfiles: [],
              })
            )
          )
        );
      });
      assert.strictEqual(
        container.querySelector('[data-testid="audience-preview-switcher"]'),
        null,
        'Unauthenticated public visitors must NEVER see owner audience preview switcher'
      );
      assert.strictEqual(
        Array.from(container.querySelector('#mobile-profile-scroll-panel')!.querySelectorAll('button')).some(
          (b) => (b.textContent || '').includes('Edit Profile') || (b.textContent || '').includes('Edit Company')
        ),
        false,
        'Unauthenticated public visitors must NEVER see owner Edit actions in mobile preview'
      );
      const visitorDesktopToggle = container.querySelector('[data-testid="desktop-view-toggle"]') as HTMLButtonElement | null;
      const visitorMobileToggle = container.querySelector('[data-testid="mobile-view-toggle"]') as HTMLButtonElement | null;
      assert.ok(
        visitorDesktopToggle && visitorMobileToggle,
        'Unauthenticated public visitors also see Desktop and Mobile preview toggles without login'
      );
      await React.act(async () => {
        visitorMobileToggle!.click();
      });
      const visitorMobileShell = container.querySelector('[data-testid="profile-card-shell"]') as HTMLElement | null;
      assert.strictEqual(visitorMobileShell?.getAttribute('data-view-mode'), 'mobile');
      assert.ok(visitorMobileShell?.className.includes('max-w-[390px]'), 'Visitor mobile preview constrains width to 390px');
      await React.act(async () => {
        visitorDesktopToggle!.click();
      });
      assert.strictEqual(
        container.querySelector('[data-testid="profile-card-shell"]')?.getAttribute('data-view-mode'),
        'desktop'
      );
      await React.act(async () => {
        visitorMobileToggle!.click();
      });
      const visitorShareBtn = container.querySelector('button[aria-label="Share Profile"]') as HTMLButtonElement | null;
      assert.ok(visitorShareBtn, 'Visitor Share button renders in preview');
      await React.act(async () => {
        visitorShareBtn!.click();
      });
      assert.strictEqual(container.querySelectorAll('[data-testid="visitor-share-view"]').length, 1, 'Visitor share view renders in-page');
      assert.strictEqual(
        container.querySelector('[data-testid="share-card-shell"]')?.getAttribute('data-view-mode'),
        'mobile',
        'Visitor mobile Share preserves mobile viewport width'
      );
      assert.ok(
        container.querySelector('[data-testid="share-card-shell"]')?.className.includes('max-w-[390px]'),
        'Visitor mobile Share constrains container to ~390px'
      );
      assert.strictEqual(container.querySelector('[role="dialog"]'), null, 'Visitor share must not use popup dialog');
      assert.ok(container.querySelector('#mobile-profile-scroll-panel'), 'Persistent Smartphone Frame remains mounted beside visitor share view');
      await React.act(async () => {
        (container.querySelector('button[aria-label="Back to profile"]') as HTMLButtonElement | null)?.click();
      });
      assert.strictEqual(
        container.querySelector('[data-testid="profile-card-shell"]')?.getAttribute('data-view-mode'),
        'mobile',
        'Closing Visitor Share returns in selected Mobile viewport mode'
      );

      // Stale SSR isOwner downgrades cleanly if /api/auth/me returns { user: null } (and avoids redundant /api/profile/list fetches)
      let profileListFetchCount = 0;
      const prevTestFetch = g.fetch;
      g.fetch = async (input: any, init?: any) => {
        const urlStr = typeof input === 'string' ? input : input?.url || '';
        if (urlStr.includes('/api/profile/list')) {
          profileListFetchCount++;
        }
        if (urlStr.includes('/api/auth/me')) {
          return new Response(JSON.stringify({ user: null, profile: null, profiles: [], onboardingCompleted: false }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return prevTestFetch(input, init);
      };
      dom.window.history.replaceState(null, '', '/profile/phase2-tester?share=true');
      await React.act(async () => {
        root.render(
          React.createElement(
            AppRouterContext.Provider,
            { value: mockAppRouter },
            React.createElement(
              ThemeProvider,
              null,
              React.createElement(PublicProfileClient, {
                initialProfile: clone(SAMPLE_PROFILE),
                session: OWNER_USER,
                isOwner: true,
                initialIsEditing: false,
                initialIsSharing: true,
                userProfiles: [clone(SAMPLE_PROFILE)],
              })
            )
          )
        );
      });
      await React.act(async () => {
        await new Promise((r) => setTimeout(r, 30));
      });
      assert.strictEqual(profileListFetchCount, 0, 'PublicProfileClient passes userProfiles to avoid redundant /api/profile/list fetches');
      assert.strictEqual(
        container.querySelectorAll('[data-testid="visitor-share-view"]').length,
        1,
        'PublicProfileClient downgrades stale owner share view to VisitorPublicShareView when /api/auth/me returns user: null'
      );
      g.fetch = prevTestFetch;

      // Code Review Regressions:
      // (1) InlineEditableSectionWrapper dropdown closes on Escape & outside mousedown
      // (2) "Clear & hide" resets section local dirty draft
      // (3) Editing contact profile.email preserves owner state across /api/auth/me visibility re-checks
      {
        dom.window.history.replaceState(null, '', '/profile/phase2-tester?edit=true');
        await React.act(async () => {
          root.render(
            React.createElement(
              AppRouterContext.Provider,
              { value: mockAppRouter },
              React.createElement(
                ThemeProvider,
                null,
                React.createElement(PublicProfileClient, {
                  key: 'review-regressions',
                  initialProfile: clone(SAMPLE_PROFILE),
                  session: OWNER_USER,
                  isOwner: true,
                  initialIsEditing: true,
                  initialIsSharing: false,
                  userProfiles: [clone(SAMPLE_PROFILE)],
                })
              )
            )
          );
        });
        await React.act(async () => {
          await new Promise((r) => setTimeout(r, 30));
        });

        const regressionPanel = container.querySelector('#profile-scroll-panel') as HTMLElement;
        const aboutOptionsBtn = regressionPanel.querySelector('button[aria-label="About options"]') as HTMLButtonElement | null;
        assert.ok(aboutOptionsBtn, 'About section options button exists');
        await React.act(async () => {
          aboutOptionsBtn!.click();
        });
        assert.ok(
          Array.from(regressionPanel.querySelectorAll('button')).some((b) => (b.textContent || '').trim() === 'Collapse section'),
          'Section dropdown menu opens on trigger click'
        );
        await React.act(async () => {
          dom.window.document.body.dispatchEvent(new dom.window.MouseEvent('mousedown', { bubbles: true }));
        });
        assert.strictEqual(
          Array.from(regressionPanel.querySelectorAll('button')).some((b) => (b.textContent || '').trim() === 'Collapse section'),
          false,
          'Section dropdown menu closes on outside mousedown'
        );
        await React.act(async () => {
          aboutOptionsBtn!.click();
        });
        await React.act(async () => {
          dom.window.document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        });
        assert.strictEqual(
          Array.from(regressionPanel.querySelectorAll('button')).some((b) => (b.textContent || '').trim() === 'Collapse section'),
          false,
          'Section dropdown menu closes on Escape'
        );

        const aboutTextarea = regressionPanel.querySelector(
          'textarea[placeholder="Write your background, experience, accomplishments, or philosophy..."]'
        ) as HTMLTextAreaElement | null;
        assert.ok(aboutTextarea, 'About textarea renders in inline edit mode');
        const setNativeTextareaValue = (el: HTMLTextAreaElement, nextVal: string) => {
          const setter = Object.getOwnPropertyDescriptor(
            dom.window.HTMLTextAreaElement.prototype,
            'value'
          )?.set;
          setter?.call(el, nextVal);
          el.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
        };
        await React.act(async () => {
          setNativeTextareaValue(aboutTextarea!, 'Unsaved dirty bio draft');
        });
        assert.strictEqual(aboutTextarea!.value, 'Unsaved dirty bio draft');
        const removeAboutBtn = regressionPanel.querySelector('button[aria-label="Remove About section"]') as HTMLButtonElement | null;
        assert.ok(removeAboutBtn, 'Remove About button exists');
        await React.act(async () => {
          removeAboutBtn!.click();
        });
        const confirmRemoveAboutBtn = Array.from(regressionPanel.querySelectorAll('button')).find(
          (b) => (b.textContent || '').trim() === 'Remove'
        ) as HTMLButtonElement | undefined;
        assert.ok(confirmRemoveAboutBtn, 'Inline Clear & hide confirmation renders');
        await React.act(async () => {
          confirmRemoveAboutBtn!.click();
        });
        const resetAboutTextarea = regressionPanel.querySelector(
          'textarea[placeholder="Write your background, experience, accomplishments, or philosophy..."]'
        ) as HTMLTextAreaElement | null;
        assert.strictEqual(
          resetAboutTextarea?.value,
          '',
          'Clear & hide resets section local dirty draft cleanly'
        );

        const contactEmailInput = regressionPanel.querySelector(
          'input[placeholder="email@example.com"]'
        ) as HTMLInputElement | null;
        assert.ok(contactEmailInput, 'Contact email input renders in inline edit mode');
        await React.act(async () => {
          setNativeInputValue(contactEmailInput!, 'changed-contact@avtive.test');
        });
        const prevVisibilityDesc = Object.getOwnPropertyDescriptor(dom.window.document, 'visibilityState');
        Object.defineProperty(dom.window.document, 'visibilityState', { value: 'visible', configurable: true });
        await React.act(async () => {
          dom.window.document.dispatchEvent(new dom.window.Event('visibilitychange'));
          await new Promise((r) => setTimeout(r, 30));
        });
        if (prevVisibilityDesc) {
          Object.defineProperty(dom.window.document, 'visibilityState', prevVisibilityDesc);
        }
        assert.strictEqual(
          container.querySelector('[data-testid="profile-card-shell"]')?.getAttribute('data-editing'),
          'true',
          'Editing contact email must not invalidate owner session across visibility re-check'
        );

        // (4) ExchangeContactModal handles whitespace avatar & non-JSON 502 error inline without alert()
        let modalAlertCalled = false;
        const prevGlobalAlert = (g as any).alert;
        (g as any).alert = () => { modalAlertCalled = true; };
        g.fetch = async (input: any, init?: any) => {
          const urlStr = typeof input === 'string' ? input : input?.url || '';
          if (urlStr.includes('/api/profile/connect')) {
            return new Response('<!DOCTYPE html><html><body>Bad Gateway</body></html>', {
              status: 502,
              headers: { 'Content-Type': 'text/html' },
            });
          }
          return prevTestFetch(input, init);
        };
        try {
          await React.act(async () => {
            root.render(
              React.createElement(ExchangeContactModal, {
                isOpen: true,
                onClose: () => { },
                profile: { ...clone(SAMPLE_PROFILE), avatar: '   ' },
              })
            );
          });
          assert.strictEqual(
            container.querySelectorAll('img').length,
            0,
            'ExchangeContactModal falls back to initials instead of rendering empty/whitespace avatar <img>'
          );
          const modalNameInput = container.querySelector('input[placeholder="Your Full Name *"]') as HTMLInputElement;
          const modalEmailInput = container.querySelector('input[placeholder="Your Email Address *"]') as HTMLInputElement;
          const modalForm = container.querySelector('form') as HTMLFormElement;
          await React.act(async () => {
            setNativeInputValue(modalNameInput, 'Alex Visitor');
            setNativeInputValue(modalEmailInput, 'alex@visitor.test');
          });
          await React.act(async () => {
            modalForm.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
            await new Promise((r) => setTimeout(r, 30));
          });
          assert.strictEqual(modalAlertCalled, false, 'ExchangeContactModal never falls back to window.alert');
          assert.ok(
            (container.querySelector('[role="alert"]')?.textContent || '').includes('A server error occurred'),
            'ExchangeContactModal displays inline server error message for non-JSON error pages'
          );
        } finally {
          (g as any).alert = prevGlobalAlert;
          g.fetch = prevTestFetch;
        }
      }

      await React.act(async () => {
        root.unmount();
      });
    } finally {
      g.window = prevWindow;
      g.self = prevSelf;
      g.document = prevDocument;
      Object.defineProperty(g, 'navigator', { value: prevNavigator, configurable: true, writable: true });
      g.HTMLElement = prevHTMLElement;
      g.Event = prevEvent;
      g.CustomEvent = prevCustomEvent;
      g.MutationObserver = prevMutationObserver;
      g.ResizeObserver = prevResizeObserver;
      g.localStorage = prevLocalStorage;
      g.fetch = prevFetch;
      g.IS_REACT_ACT_ENVIRONMENT = prevAct;
    }
  });

  await test('POST /api/auth/register returns 400 JSON for invalid JSON payloads instead of 500', async () => {
    const req = new NextRequest('http://localhost:3000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid-json',
    });
    const res = await registerPOST(req);
    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.strictEqual(data.error, 'Invalid request payload.');
  });

  console.log(`\n✓ Phase 2 Test Suite complete: ${passed} passed, 0 failed.\n`);
}

runTests().catch((err) => {
  console.error('\n✗ Phase 2 Test Suite FAILED:', err);
  process.exit(1);
});
