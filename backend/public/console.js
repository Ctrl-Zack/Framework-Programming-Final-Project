// Ritmo developer console (B11). Plain browser JavaScript, no build step.
// Rules: no inline scripts or handlers (CSP), listeners via addEventListener only,
// and all server text is shown with textContent (never parsed as HTML) so it cannot inject markup.
'use strict';

// ---------- API helper ----------

let accessToken = null; // kept in memory only, never in browser storage

async function refreshSession() {
  const res = await fetch('/api/auth/refresh', { method: 'POST', credentials: 'same-origin' });
  if (!res.ok) {
    accessToken = null;
    return false;
  }
  accessToken = (await res.json()).accessToken;
  return true;
}

/** fetch('/api' + path) with the Bearer token; on 401 refreshes once and retries. */
async function api(method, path, body, retried = false) {
  const headers = {};
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  const res = await fetch('/api' + path, {
    method,
    headers,
    credentials: 'same-origin',
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });
  if (res.status === 401 && !retried && !path.startsWith('/auth/') && (await refreshSession())) {
    return api(method, path, body, true);
  }
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) throw Object.assign(new Error(`${res.status}`), { status: res.status, data });
  return data;
}

// ---------- small DOM helpers ----------

/** Creates an element; `text` always goes through textContent. */
function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'text') node.textContent = value;
    else if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value);
  }
  for (const child of [].concat(children)) if (child) node.append(child);
  return node;
}

const button = (label, onClick) => el('button', { type: 'button', class: 'small', text: label, onclick: onClick });

/** Prints a result or an error as JSON into a <pre>. */
function show(out, data, isError = false) {
  out.replaceChildren(el('pre', { class: isError ? 'error' : '', text: typeof data === 'string' ? data : JSON.stringify(data, null, 2) }));
}

/** Runs `fn`, prints its result (or the error body) into `out`, and returns the result. */
async function run(out, fn) {
  try {
    const data = await fn();
    show(out, data ?? '(no content)');
    return data;
  } catch (err) {
    show(out, err.data ?? String(err), true);
    return undefined;
  }
}

// ---------- form builder ----------
// A card is { title, fields, submit, action(values, out) }. Field types: text (default),
// number, password, email, textarea, select, checkbox, color, date, file, files.

function readValues(form, fields) {
  const values = {};
  for (const f of fields) {
    const input = form.elements[f.name];
    if (f.type === 'checkbox') values[f.name] = input.checked;
    else if (f.type === 'file') values[f.name] = input.files[0];
    else if (f.type === 'files') values[f.name] = [...input.files];
    else if (f.type === 'number') values[f.name] = input.value === '' ? undefined : Number(input.value);
    else values[f.name] = input.value === '' ? undefined : input.value;
  }
  return values;
}

function fieldInput(f) {
  const common = { name: f.name };
  if (f.type === 'textarea') return el('textarea', { ...common, rows: '3' });
  if (f.type === 'select') {
    return el('select', common, f.options.map((o) => el('option', { value: o, text: o === '' ? '(any)' : o })));
  }
  if (f.type === 'files') return el('input', { ...common, type: 'file', multiple: 'multiple' });
  const input = el('input', { ...common, type: f.type ?? 'text' });
  if (f.value !== undefined) input.value = f.value;
  if (f.placeholder) input.placeholder = f.placeholder;
  return input;
}

function card({ title, fields = [], submit = 'Send', action, wide = false }) {
  const out = el('div', { class: 'out' });
  const form = el('form', {}, [
    ...fields.map((f) =>
      el('label', {}, f.type === 'checkbox' ? [fieldInput({ ...f }), ` ${f.label}`] : [`${f.label}`, fieldInput(f)]),
    ),
    el('button', { type: 'submit', text: submit }),
  ]);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    action(readValues(form, fields), out);
  });
  return el('div', { class: wide ? 'card wide' : 'card' }, [el('h3', { text: title }), form, out]);
}

/** Drops undefined values so optional fields are not sent. */
const clean = (obj) => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
/** Builds a query string from the defined values. */
const qs = (obj) => {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === '') continue;
    for (const item of [].concat(v)) params.append(k, item);
  }
  const s = params.toString();
  return s ? `?${s}` : '';
};
const form1 = (name, file) => {
  const data = new FormData();
  data.append(name, file);
  return data;
};

// ---------- session ----------

async function updateSession() {
  const label = document.getElementById('session');
  if (!accessToken) {
    label.textContent = 'Not logged in';
    return;
  }
  try {
    const me = await api('GET', '/auth/me');
    label.textContent = `${me.username} (${me.role}${me.emailVerified ? '' : ', unverified'})`;
  } catch {
    label.textContent = 'Not logged in';
  }
}

// ---------- player ----------
// Counts real playback: timeupdate deltas under 1.5 s add up, so seeking does not count.
// After min(30 s, duration) the play is reported once.

const player = { trackId: null, durationSec: 0, listened: 0, lastTime: 0, reported: false };

async function playTrack(track) {
  const status = document.getElementById('play-status');
  try {
    const { url, previewOnly } = await api('GET', `/tracks/${track.id}/stream-url`);
    const audio = document.getElementById('audio');
    Object.assign(player, { trackId: track.id, durationSec: track.durationSec, listened: 0, lastTime: 0, reported: false });
    audio.src = url;
    await audio.play();
    document.getElementById('now-playing').textContent = `${track.title}${previewOnly ? ' (30 s preview)' : ''}`;
    status.textContent = '';
  } catch (err) {
    status.textContent = `Cannot play: ${err.status ?? err}`;
  }
}

function setupPlayer() {
  const audio = document.getElementById('audio');
  const status = document.getElementById('play-status');
  audio.addEventListener('timeupdate', async () => {
    const delta = audio.currentTime - player.lastTime;
    player.lastTime = audio.currentTime;
    if (delta > 0 && delta < 1.5) player.listened += delta;
    const threshold = Math.min(30, player.durationSec);
    if (!player.reported && player.trackId && player.listened >= threshold) {
      player.reported = true;
      try {
        const res = await api('POST', `/tracks/${player.trackId}/plays`, { listenedSec: Math.floor(player.listened) });
        status.textContent = res.counted ? 'Play counted' : 'Play not counted';
      } catch (err) {
        status.textContent = `Play report failed: ${err.status}`;
      }
    }
  });
  audio.addEventListener('seeked', () => {
    player.lastTime = audio.currentTime; // a seek is never listening time
  });
}

/** A table of tracks with Play buttons (and optional extra buttons per row). */
function trackTable(tracks, extra) {
  return el('table', {}, [
    el('tr', {}, ['', 'Title', 'Artist', 'Length', 'Plays', 'Id'].map((h) => el('th', { text: h }))),
    ...tracks.map((t) =>
      el('tr', {}, [
        el('td', {}, [button('Play', () => playTrack(t)), extra ? extra(t) : null]),
        el('td', { text: t.title }),
        el('td', { text: t.artist ? t.artist.artistName : '' }),
        el('td', { text: `${Math.floor(t.durationSec / 60)}:${String(t.durationSec % 60).padStart(2, '0')}` }),
        el('td', { text: String(t.playCount) }),
        el('td', { text: t.id }),
      ]),
    ),
  ]);
}

/** Prints JSON and, above it, a playable track table. */
function showTracks(out, data, tracks) {
  show(out, data);
  out.prepend(trackTable(tracks));
}

// ---------- sections ----------

const SECTIONS = {
  Auth: () => [
    card({
      title: 'Register',
      fields: [
        { name: 'email', label: 'Email', type: 'email' },
        { name: 'username', label: 'Username' },
        { name: 'displayName', label: 'Display name' },
        { name: 'password', label: 'Password', type: 'password' },
        { name: 'artistName', label: 'Artist name (optional)' },
      ],
      action: (v, out) => run(out, () => api('POST', '/auth/register', clean(v))),
    }),
    card({
      title: 'Login',
      fields: [
        { name: 'email', label: 'Email', type: 'email' },
        { name: 'password', label: 'Password', type: 'password' },
      ],
      action: async (v, out) => {
        const res = await run(out, () => api('POST', '/auth/login', v));
        if (res) {
          accessToken = res.accessToken;
          show(out, { ...res, accessToken: '(kept in memory)' });
          updateSession();
        }
      },
    }),
    card({
      title: 'Session',
      submit: 'GET /auth/me',
      action: (v, out) => run(out, () => api('GET', '/auth/me')),
    }),
    card({
      title: 'Logout',
      submit: 'Logout',
      action: async (v, out) => {
        await run(out, () => api('POST', '/auth/logout'));
        accessToken = null;
        updateSession();
      },
    }),
    card({
      title: 'Resend verification email',
      submit: 'Resend',
      action: (v, out) => run(out, () => api('POST', '/auth/resend-verification')),
    }),
    card({
      title: 'Forgot password',
      fields: [{ name: 'email', label: 'Email', type: 'email' }],
      action: (v, out) => run(out, () => api('POST', '/auth/forgot-password', v)),
    }),
    card({
      title: 'Reset password (token from the email)',
      fields: [
        { name: 'token', label: 'Token' },
        { name: 'password', label: 'New password', type: 'password' },
      ],
      action: (v, out) => run(out, () => api('POST', '/auth/reset-password', v)),
    }),
    card({
      title: 'Become an artist',
      fields: [{ name: 'artistName', label: 'Artist name' }],
      action: async (v, out) => {
        await run(out, () => api('POST', '/me/artist-profile', v));
        updateSession();
      },
    }),
    card({
      title: 'Edit profile',
      fields: [
        { name: 'displayName', label: 'Display name' },
        { name: 'bio', label: 'Bio', type: 'textarea' },
        { name: 'newReleases', label: 'New release emails', type: 'select', options: ['', 'true', 'false'] },
        { name: 'weeklyReport', label: 'Weekly report emails', type: 'select', options: ['', 'true', 'false'] },
      ],
      action: (v, out) => {
        const prefs = clean({
          newReleases: v.newReleases === undefined ? undefined : v.newReleases === 'true',
          weeklyReport: v.weeklyReport === undefined ? undefined : v.weeklyReport === 'true',
        });
        const body = clean({ displayName: v.displayName, bio: v.bio, emailPrefs: Object.keys(prefs).length ? prefs : undefined });
        return run(out, () => api('PATCH', '/me', body));
      },
    }),
    card({
      title: 'Avatar',
      fields: [{ name: 'file', label: 'Image', type: 'file' }],
      submit: 'Upload',
      action: (v, out) => run(out, () => api('POST', '/me/avatar', form1('file', v.file))),
    }),
    card({
      title: 'Delete account',
      fields: [{ name: 'password', label: 'Current password', type: 'password' }],
      submit: 'Delete my account',
      action: async (v, out) => {
        await run(out, () => api('DELETE', '/me', v));
        accessToken = null;
        updateSession();
      },
    }),
  ],

  Studio: () => [
    card({
      title: 'My albums',
      fields: [{ name: 'status', label: 'Status', type: 'select', options: ['', 'DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'REJECTED', 'TAKEN_DOWN'] }],
      submit: 'List',
      action: (v, out) => run(out, () => api('GET', `/me/albums${qs(v)}`)),
    }),
    card({
      title: 'Create album',
      fields: [
        { name: 'title', label: 'Title' },
        { name: 'type', label: 'Type', type: 'select', options: ['SINGLE', 'EP', 'ALBUM'] },
        { name: 'genreId', label: 'Genre id (1-10)', type: 'number', value: '1' },
        { name: 'releaseDate', label: 'Release date', type: 'date' },
        { name: 'description', label: 'Description', type: 'textarea' },
        { name: 'cassetteColor', label: 'Cassette colour', type: 'color', value: '#e4572e' },
        { name: 'cassetteStyle', label: 'Cassette style', type: 'select', options: ['CLASSIC', 'CHROME', 'METAL', 'CLEAR'] },
      ],
      action: (v, out) => run(out, () => api('POST', '/albums', clean({ ...v, cassetteColor: v.cassetteColor && v.cassetteColor.toUpperCase() }))),
    }),
    card({
      title: 'Upload cover',
      fields: [
        { name: 'albumId', label: 'Album id' },
        { name: 'file', label: 'Image (min 500x500)', type: 'file' },
      ],
      submit: 'Upload',
      action: (v, out) => run(out, () => api('POST', `/albums/${v.albumId}/cover`, form1('file', v.file))),
    }),
    card({
      title: 'Upload track',
      fields: [
        { name: 'albumId', label: 'Album id' },
        { name: 'title', label: 'Title' },
        { name: 'explicit', label: 'Explicit', type: 'checkbox' },
        { name: 'file', label: 'Audio (MP3, WAV, FLAC, OGG)', type: 'file' },
      ],
      submit: 'Upload',
      action: (v, out) => {
        const data = form1('file', v.file);
        if (v.title) data.append('title', v.title);
        data.append('explicit', String(v.explicit));
        return run(out, () => api('POST', `/albums/${v.albumId}/tracks`, data));
      },
    }),
    card({
      title: 'Bulk upload tracks',
      fields: [
        { name: 'albumId', label: 'Album id' },
        { name: 'files', label: 'Audio files (titles from file names)', type: 'files' },
      ],
      submit: 'Upload all',
      action: (v, out) => {
        const data = new FormData();
        for (const f of v.files) data.append('files', f);
        return run(out, () => api('POST', `/albums/${v.albumId}/tracks/bulk`, data));
      },
    }),
    card({
      title: 'Submit for review',
      fields: [
        { name: 'albumId', label: 'Album id' },
        { name: 'confirmRights', label: 'I own or have licensed all rights to this music', type: 'checkbox' },
      ],
      submit: 'Submit',
      action: (v, out) => run(out, () => api('POST', `/albums/${v.albumId}/submit`, { confirmRights: v.confirmRights })),
    }),
    card({
      title: 'Album actions',
      fields: [
        { name: 'albumId', label: 'Album id' },
        { name: 'op', label: 'Action', type: 'select', options: ['reopen', 'unpublish', 'status-log', 'delete'] },
      ],
      submit: 'Run',
      action: (v, out) => {
        if (v.op === 'status-log') return run(out, () => api('GET', `/albums/${v.albumId}/status-log`));
        if (v.op === 'delete') return run(out, () => api('DELETE', `/albums/${v.albumId}`));
        return run(out, () => api('POST', `/albums/${v.albumId}/${v.op}`));
      },
    }),
    card({
      title: 'Hide or show a track',
      fields: [
        { name: 'trackId', label: 'Track id' },
        { name: 'hidden', label: 'Hidden', type: 'checkbox' },
      ],
      submit: 'Save',
      action: (v, out) => run(out, () => api('PATCH', `/tracks/${v.trackId}/visibility`, { hidden: v.hidden })),
    }),
  ],

  Admin: () => [
    card({
      title: 'Review queue',
      fields: [{ name: 'status', label: 'Status', type: 'select', options: ['PENDING_REVIEW', 'PUBLISHED', 'REJECTED', 'TAKEN_DOWN', 'DRAFT'] }],
      submit: 'Load',
      wide: true,
      action: async (v, out) => {
        const page = await run(out, () => api('GET', `/admin/releases${qs(v)}`));
        if (!page) return;
        const decide = (album, op) => async () => {
          const reason = op === 'approve' ? undefined : prompt(`Reason for ${op} (10-500 characters)`);
          if (op !== 'approve' && !reason) return;
          await run(out, () => api('POST', `/admin/releases/${album.id}/${op}`, reason ? { reason } : undefined));
        };
        out.prepend(
          el('table', {}, page.data.map((a) =>
            el('tr', {}, [
              el('td', { text: a.title }),
              el('td', { text: a.artist.artistName }),
              el('td', { text: a.status }),
              el('td', {}, [button('Approve', decide(a, 'approve')), button('Reject', decide(a, 'reject')), button('Take down', decide(a, 'takedown'))]),
            ]),
          )),
        );
      },
    }),
    card({
      title: 'Reports',
      fields: [
        { name: 'status', label: 'Status', type: 'select', options: ['', 'OPEN', 'DISMISSED', 'ACTION_TAKEN'] },
        { name: 'reason', label: 'Reason', type: 'select', options: ['', 'COPYRIGHT', 'OFFENSIVE', 'SPAM', 'OTHER'] },
      ],
      submit: 'Load',
      action: async (v, out) => {
        const page = await run(out, () => api('GET', `/admin/reports${qs(v)}`));
        if (!page) return;
        const resolve = (r, status) => () => run(out, () => api('PATCH', `/admin/reports/${r.id}`, clean({ status, note: prompt('Note (optional)') || undefined })));
        out.prepend(
          el('table', {}, page.data.map((r) =>
            el('tr', {}, [
              el('td', { text: `${r.targetType} ${r.reason}` }),
              el('td', { text: r.status }),
              el('td', {}, r.status === 'OPEN' ? [button('Dismiss', resolve(r, 'DISMISSED')), button('Action taken', resolve(r, 'ACTION_TAKEN'))] : []),
            ]),
          )),
        );
      },
    }),
    card({
      title: 'Users',
      fields: [
        { name: 'q', label: 'Username or email contains' },
        { name: 'role', label: 'Role', type: 'select', options: ['', 'LISTENER', 'ARTIST', 'ADMIN'] },
        { name: 'suspended', label: 'Suspended', type: 'select', options: ['', 'true', 'false'] },
      ],
      submit: 'Search',
      action: async (v, out) => {
        const page = await run(out, () => api('GET', `/admin/users${qs(v)}`));
        if (!page) return;
        out.prepend(
          el('table', {}, page.data.map((u) =>
            el('tr', {}, [
              el('td', { text: u.username }),
              el('td', { text: u.role }),
              el('td', {}, [
                button(u.suspended ? 'Unsuspend' : 'Suspend', () => run(out, () => api('PATCH', `/admin/users/${u.id}`, { suspended: !u.suspended }))),
              ]),
            ]),
          )),
        );
      },
    }),
    card({ title: 'Platform stats', submit: 'Load', action: (v, out) => run(out, () => api('GET', '/admin/stats')) }),
  ],

  Browse: () => [
    card({
      title: 'Search',
      wide: true,
      fields: [
        { name: 'q', label: 'Text' },
        { name: 'type', label: 'Type', type: 'select', options: ['all', 'tracks', 'albums', 'artists', 'playlists'] },
        { name: 'genreId', label: 'Genre ids (comma-separated)' },
        { name: 'yearFrom', label: 'Year from', type: 'number' },
        { name: 'yearTo', label: 'Year to', type: 'number' },
        { name: 'minDuration', label: 'Min duration (s)', type: 'number' },
        { name: 'maxDuration', label: 'Max duration (s)', type: 'number' },
        { name: 'explicit', label: 'Explicit', type: 'select', options: ['', 'true', 'false'] },
        { name: 'albumType', label: 'Album type', type: 'select', options: ['', 'SINGLE', 'EP', 'ALBUM'] },
        { name: 'sort', label: 'Sort', type: 'select', options: ['', 'popularity', 'newest', 'title', 'duration', 'followers', 'name'] },
        { name: 'order', label: 'Order', type: 'select', options: ['', 'asc', 'desc'] },
        { name: 'page', label: 'Page', type: 'number' },
      ],
      action: async (v, out) => {
        const query = { ...v, genreId: v.genreId ? v.genreId.split(',').map((s) => s.trim()) : undefined };
        const res = await run(out, () => api('GET', `/search${qs(query)}`));
        const tracks = res && (v.type === 'tracks' ? res.data : v.type === 'all' ? res.tracks : null);
        if (tracks) showTracks(out, res, tracks);
      },
    }),
    card({
      title: 'New releases',
      submit: 'Load',
      action: (v, out) => run(out, () => api('GET', '/browse/new-releases')),
    }),
    card({
      title: 'Trending (7 days)',
      submit: 'Load',
      action: async (v, out) => {
        const tracks = await run(out, () => api('GET', '/browse/trending'));
        if (tracks) showTracks(out, tracks, tracks);
      },
    }),
    card({
      title: 'Album page',
      fields: [{ name: 'albumId', label: 'Album id' }],
      submit: 'Open',
      action: async (v, out) => {
        const album = await run(out, () => api('GET', `/albums/${v.albumId}`));
        if (album) showTracks(out, album, album.tracks.map((t) => ({ ...t, artist: album.artist })));
      },
    }),
    card({
      title: 'Artist page',
      fields: [{ name: 'slug', label: 'Artist slug' }],
      submit: 'Open',
      action: async (v, out) => {
        const artist = await run(out, () => api('GET', `/artists/${v.slug}`));
        if (artist) showTracks(out, artist, artist.topTracks);
      },
    }),
    card({ title: 'Genres', submit: 'Load', action: (v, out) => run(out, () => api('GET', '/genres')) }),
    card({
      title: 'Report content',
      fields: [
        { name: 'targetType', label: 'Type', type: 'select', options: ['TRACK', 'ALBUM', 'PLAYLIST'] },
        { name: 'targetId', label: 'Id' },
        { name: 'reason', label: 'Reason', type: 'select', options: ['COPYRIGHT', 'OFFENSIVE', 'SPAM', 'OTHER'] },
        { name: 'details', label: 'Details', type: 'textarea' },
      ],
      submit: 'Report',
      action: (v, out) => run(out, () => api('POST', '/reports', clean(v))),
    }),
  ],

  Player: () => [
    card({
      title: 'Play a track by id',
      fields: [{ name: 'trackId', label: 'Track id' }],
      submit: 'Play',
      action: async (v, out) => {
        const track = await run(out, () => api('GET', `/tracks/${v.trackId}`));
        if (track) playTrack(track);
      },
    }),
    card({
      title: 'How plays are counted',
      submit: 'Show stream URL',
      fields: [{ name: 'trackId', label: 'Track id' }],
      action: (v, out) => run(out, () => api('GET', `/tracks/${v.trackId}/stream-url`)),
    }),
  ],

  Playlists: () => [
    card({
      title: 'My mixtapes',
      fields: [{ name: 'scope', label: 'Scope', type: 'select', options: ['all', 'owned', 'shared'] }],
      submit: 'List',
      action: (v, out) => run(out, () => api('GET', `/me/playlists${qs(v)}`)),
    }),
    card({
      title: 'Create mixtape',
      fields: [
        { name: 'title', label: 'Title' },
        { name: 'description', label: 'Description', type: 'textarea' },
        { name: 'visibility', label: 'Visibility', type: 'select', options: ['PRIVATE', 'UNLISTED', 'PUBLIC'] },
        { name: 'cassetteColor', label: 'Colour', type: 'color', value: '#2e86ab' },
        { name: 'allowDuplicates', label: 'Allow duplicates', type: 'checkbox' },
      ],
      action: (v, out) => run(out, () => api('POST', '/playlists', clean({ ...v, cassetteColor: v.cassetteColor && v.cassetteColor.toUpperCase() }))),
    }),
    card({
      title: 'Open mixtape (reorder, remove)',
      wide: true,
      fields: [{ name: 'playlistId', label: 'Mixtape id' }],
      submit: 'Open',
      action: function open(v, out) {
        const load = async (promise) => {
          const pl = await run(out, () => promise);
          if (!pl) return;
          const ids = pl.entries.map((e) => e.entryId);
          // Builds the full new order and sends it with PUT .../tracks/order.
          const move = (i, delta) => () => {
            const order = [...ids];
            [order[i], order[i + delta]] = [order[i + delta], order[i]];
            load(api('PUT', `/playlists/${pl.id}/tracks/order`, { entryIds: order }));
          };
          out.prepend(
            trackTable(pl.entries.map((e) => ({ ...e.track, entryIndex: e.position, entryId: e.entryId, available: e.available })), (t) =>
              el('span', {}, [
                t.entryIndex > 0 ? button('Up', move(t.entryIndex, -1)) : null,
                t.entryIndex < ids.length - 1 ? button('Down', move(t.entryIndex, 1)) : null,
                button('Remove', () => load(api('DELETE', `/playlists/${pl.id}/tracks/${t.entryId}`))),
                t.available ? null : el('em', { text: ' unavailable' }),
              ]),
            ),
          );
        };
        load(api('GET', `/playlists/${v.playlistId}`));
      },
    }),
    card({
      title: 'Add track',
      fields: [
        { name: 'playlistId', label: 'Mixtape id' },
        { name: 'trackId', label: 'Track id' },
      ],
      submit: 'Add',
      action: (v, out) => run(out, () => api('POST', `/playlists/${v.playlistId}/tracks`, { trackId: v.trackId })),
    }),
    card({
      title: 'Edit mixtape',
      fields: [
        { name: 'playlistId', label: 'Mixtape id' },
        { name: 'title', label: 'Title' },
        { name: 'visibility', label: 'Visibility', type: 'select', options: ['', 'PRIVATE', 'UNLISTED', 'PUBLIC'] },
        { name: 'op', label: 'Action', type: 'select', options: ['update', 'delete'] },
      ],
      submit: 'Run',
      action: (v, out) =>
        v.op === 'delete'
          ? run(out, () => api('DELETE', `/playlists/${v.playlistId}`))
          : run(out, () => api('PATCH', `/playlists/${v.playlistId}`, clean({ title: v.title, visibility: v.visibility }))),
    }),
    card({
      title: 'Mixtape cover',
      fields: [
        { name: 'playlistId', label: 'Mixtape id' },
        { name: 'file', label: 'Image', type: 'file' },
      ],
      submit: 'Upload',
      action: (v, out) => run(out, () => api('POST', `/playlists/${v.playlistId}/cover`, form1('file', v.file))),
    }),
    card({
      title: 'Collaborators',
      fields: [
        { name: 'playlistId', label: 'Mixtape id' },
        { name: 'username', label: 'Username' },
        { name: 'role', label: 'Role', type: 'select', options: ['EDITOR', 'VIEWER'] },
        { name: 'op', label: 'Action', type: 'select', options: ['invite', 'change role (user id)', 'remove (user id)'] },
      ],
      submit: 'Run',
      action: (v, out) => {
        if (v.op === 'invite') return run(out, () => api('POST', `/playlists/${v.playlistId}/collaborators`, { username: v.username, role: v.role }));
        if (v.op.startsWith('change')) return run(out, () => api('PATCH', `/playlists/${v.playlistId}/collaborators/${v.username}`, { role: v.role }));
        return run(out, () => api('DELETE', `/playlists/${v.playlistId}/collaborators/${v.username}`));
      },
    }),
    card({
      title: 'My invites',
      submit: 'Load',
      action: async (v, out) => {
        const invites = await run(out, () => api('GET', '/me/invites'));
        if (!invites) return;
        out.prepend(
          el('table', {}, invites.map((i) =>
            el('tr', {}, [
              el('td', { text: `${i.playlist.title} (${i.role}) from ${i.invitedBy.username}` }),
              el('td', {}, [
                button('Accept', () => run(out, () => api('POST', `/me/invites/${i.playlist.id}/accept`))),
                button('Decline', () => run(out, () => api('POST', `/me/invites/${i.playlist.id}/decline`))),
              ]),
            ]),
          )),
        );
      },
    }),
  ],

  Library: () => [
    card({
      title: 'Like, save, follow',
      fields: [
        { name: 'kind', label: 'What', type: 'select', options: ['likes/tracks', 'saved-albums', 'following'] },
        { name: 'id', label: 'Track, album or artist id' },
        { name: 'method', label: 'Do', type: 'select', options: ['PUT', 'DELETE'] },
      ],
      action: (v, out) => run(out, () => api(v.method, `/me/${v.kind}/${v.id}`)),
    }),
    card({
      title: 'Lists',
      fields: [{ name: 'kind', label: 'List', type: 'select', options: ['likes/tracks', 'saved-albums', 'following'] }],
      submit: 'Load',
      action: async (v, out) => {
        const page = await run(out, () => api('GET', `/me/${v.kind}`));
        if (page && v.kind === 'likes/tracks') showTracks(out, page, page.data);
      },
    }),
    card({
      title: 'History',
      fields: [
        { name: 'from', label: 'From', type: 'date' },
        { name: 'to', label: 'To', type: 'date' },
        { name: 'genreId', label: 'Genre id', type: 'number' },
      ],
      submit: 'Load',
      action: (v, out) => run(out, () => api('GET', `/me/history${qs(v)}`)),
    }),
    card({ title: 'My top 5 (30 days)', submit: 'Load', action: (v, out) => run(out, () => api('GET', '/me/stats/top')) }),
  ],

  Analytics: () => {
    const scope = { name: 'artistId', label: 'Artist id (admins only)' };
    return [
      card({
        title: 'Summary',
        fields: [{ name: 'period', label: 'Period', type: 'select', options: ['week', 'day', 'month'] }, scope],
        submit: 'Load',
        action: (v, out) => run(out, () => api('GET', `/artist/analytics/summary${qs(v)}`)),
      }),
      card({
        title: 'Plays per day',
        wide: true,
        fields: [{ name: 'from', label: 'From', type: 'date' }, { name: 'to', label: 'To', type: 'date' }, scope],
        submit: 'Load',
        action: async (v, out) => {
          const days = await run(out, () => api('GET', `/artist/analytics/plays${qs(v)}`));
          if (days) out.prepend(barChart(days));
        },
      }),
      card({
        title: 'Followers per day',
        fields: [{ name: 'from', label: 'From', type: 'date' }, { name: 'to', label: 'To', type: 'date' }, scope],
        submit: 'Load',
        action: async (v, out) => {
          const days = await run(out, () => api('GET', `/artist/analytics/followers${qs(v)}`));
          if (days) out.prepend(barChart(days));
        },
      }),
      card({
        title: 'Top tracks',
        fields: [{ name: 'limit', label: 'Limit', type: 'number', value: '10' }, scope],
        submit: 'Load',
        action: (v, out) => run(out, () => api('GET', `/artist/analytics/top-tracks${qs(v)}`)),
      }),
      card({
        title: 'Status breakdown',
        fields: [scope],
        submit: 'Load',
        action: (v, out) => run(out, () => api('GET', `/artist/analytics/status-breakdown${qs(v)}`)),
      }),
      card({
        title: 'Alerts',
        fields: [scope],
        submit: 'Load',
        action: (v, out) => run(out, () => api('GET', `/artist/analytics/alerts${qs(v)}`)),
      }),
    ];
  },

  Raw: () => [
    card({
      title: 'Raw request',
      wide: true,
      fields: [
        { name: 'method', label: 'Method', type: 'select', options: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] },
        { name: 'path', label: 'Path after /api', placeholder: '/health' },
        { name: 'body', label: 'JSON body', type: 'textarea' },
      ],
      action: (v, out) => {
        let body;
        try {
          body = v.body ? JSON.parse(v.body) : undefined;
        } catch {
          return show(out, 'The body is not valid JSON', true);
        }
        return run(out, () => api(v.method, v.path || '/health', body));
      },
    }),
  ],
};

/** A simple SVG bar chart of { date, value } points, built with DOM calls only. */
function barChart(days) {
  const ns = 'http://www.w3.org/2000/svg';
  const width = Math.max(300, days.length * 12);
  const height = 120;
  const max = Math.max(1, ...days.map((d) => d.value));
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'bars');
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height + 14));
  days.forEach((d, i) => {
    const h = Math.round((d.value / max) * height);
    const rect = document.createElementNS(ns, 'rect');
    rect.setAttribute('x', String(i * 12));
    rect.setAttribute('y', String(height - h));
    rect.setAttribute('width', '10');
    rect.setAttribute('height', String(h));
    const title = document.createElementNS(ns, 'title');
    title.textContent = `${d.date}: ${d.value}`;
    rect.append(title);
    svg.append(rect);
  });
  const label = document.createElementNS(ns, 'text');
  label.setAttribute('x', '0');
  label.setAttribute('y', String(height + 12));
  label.textContent = `${days[0].date} .. ${days[days.length - 1].date} (max ${max})`;
  svg.append(label);
  return svg;
}

// ---------- start ----------

function setupTabs() {
  const tabs = document.getElementById('tabs');
  const sections = document.getElementById('sections');
  const names = Object.keys(SECTIONS);
  for (const name of names) {
    const section = el('section', { id: `section-${name}` }, SECTIONS[name]());
    sections.append(section);
    tabs.append(
      el('button', {
        type: 'button',
        text: name,
        onclick: () => {
          for (const b of tabs.children) b.classList.toggle('active', b.textContent === name);
          for (const s of sections.children) s.classList.toggle('active', s.id === `section-${name}`);
        },
      }),
    );
  }
  tabs.firstElementChild.click();
}

document.addEventListener('DOMContentLoaded', async () => {
  setupTabs();
  setupPlayer();
  await refreshSession(); // restores the session from the refresh cookie, if any
  updateSession();
});
