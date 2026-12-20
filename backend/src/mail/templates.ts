// One function per email (PRODUCT_SPEC.md section 9, E1-E9). Every interpolated value goes
// through esc(), so names and titles chosen by users cannot inject HTML.

export type Email = { subject: string; html: string; text: string };

export function esc(value: string | number): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Wraps paragraphs (already escaped HTML) in a minimal inline-styled layout. */
function layout(
  title: string,
  paragraphs: string[],
  button?: { label: string; url: string },
): string {
  const body = paragraphs
    .map((p) => `<p style="margin:0 0 12px">${p}</p>`)
    .join('');
  const action = button
    ? `<p style="margin:20px 0"><a href="${esc(button.url)}" style="background:#E4572E;color:#fff;padding:10px 18px;border-radius:4px;text-decoration:none">${esc(button.label)}</a></p>`
    : '';
  return `<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;color:#222;max-width:560px;margin:0 auto;padding:24px">
<h2 style="color:#2E86AB;margin:0 0 16px">${esc(title)}</h2>${body}${action}
<p style="color:#888;font-size:12px;margin-top:24px">Ritmo, your music on tape.</p></body></html>`;
}

/** Plain-text version: the same lines, with the link written out. */
function plain(lines: string[], url?: string): string {
  return [...lines, ...(url ? ['', url] : []), '', 'Ritmo'].join('\n');
}

export function verifyEmail(name: string, url: string): Email {
  const lines = [
    `Hi ${name},`,
    'Confirm your email address to finish setting up your Ritmo account. The link is valid for 24 hours.',
  ];
  return {
    subject: 'Verify your email',
    html: layout('Verify your email', [`Hi ${esc(name)},`, esc(lines[1])], {
      label: 'Verify email',
      url,
    }),
    text: plain(lines, url),
  };
}

export function resetPassword(name: string, url: string): Email {
  const lines = [
    `Hi ${name},`,
    'Someone asked to reset your Ritmo password. The link is valid for 1 hour. If it was not you, ignore this email.',
  ];
  return {
    subject: 'Reset your password',
    html: layout('Reset your password', [`Hi ${esc(name)},`, esc(lines[1])], {
      label: 'Choose a new password',
      url,
    }),
    text: plain(lines, url),
  };
}

export function releaseSubmitted(name: string, album: string): Email {
  const lines = [
    `Hi ${name},`,
    `"${album}" was submitted for review. We will email you when an admin has decided.`,
  ];
  return {
    subject: `Release submitted: ${album}`,
    html: layout('Release submitted', lines.map(esc)),
    text: plain(lines),
  };
}

const DECISION_TEXT = {
  PUBLISHED: 'was approved and published',
  REJECTED: 'was rejected',
  TAKEN_DOWN: 'was taken down',
} as const;
export type Decision = keyof typeof DECISION_TEXT;

export function releaseDecision(
  name: string,
  album: string,
  status: Decision,
  reason: string | null,
  url: string,
): Email {
  const lines = [
    `Hi ${name},`,
    `"${album}" ${DECISION_TEXT[status]}.`,
    ...(reason ? [`Reason: ${reason}`] : []),
  ];
  return {
    subject: `Release ${status === 'PUBLISHED' ? 'approved' : status === 'REJECTED' ? 'rejected' : 'taken down'}: ${album}`,
    html: layout('Release update', lines.map(esc), {
      label: 'Open the album',
      url,
    }),
    text: plain(lines, url),
  };
}

export function newRelease(
  name: string,
  artist: string,
  album: string,
  url: string,
): Email {
  const lines = [`Hi ${name},`, `${artist} just released "${album}".`];
  return {
    subject: `New release from ${artist}: ${album}`,
    html: layout('New release', lines.map(esc), { label: 'Listen now', url }),
    text: plain(
      [
        ...lines,
        'You get this because you follow the artist. Turn it off in your email preferences.',
      ],
      url,
    ),
  };
}

export function playlistInvite(
  name: string,
  inviter: string,
  playlist: string,
  role: string,
  url: string,
): Email {
  const lines = [
    `Hi ${name},`,
    `${inviter} invited you to the mixtape "${playlist}" as ${role.toLowerCase()}. Accept or decline the invite in Ritmo.`,
  ];
  return {
    subject: `Mixtape invite: ${playlist}`,
    html: layout('Mixtape invite', lines.map(esc), {
      label: 'See your invites',
      url,
    }),
    text: plain(lines, url),
  };
}

export function storageAlmostFull(name: string, usedPct: number): Email {
  const lines = [
    `Hi ${name},`,
    `Your storage is ${usedPct}% full. Delete drafts or old uploads to make room for new tracks.`,
  ];
  return {
    subject: 'Storage almost full',
    html: layout('Storage almost full', lines.map(esc)),
    text: plain(lines),
  };
}

export type WeeklyNumbers = {
  plays: number;
  playsChangePct: number | null;
  uniqueListeners: number;
  newFollowers: number;
  topTracks: { title: string; plays: number }[];
};

export function weeklyReport(
  name: string,
  n: WeeklyNumbers,
  url: string,
): Email {
  const change =
    n.playsChangePct === null
      ? 'no plays the week before'
      : `${n.playsChangePct > 0 ? '+' : ''}${n.playsChangePct}% vs the week before`;
  const top = n.topTracks.length
    ? n.topTracks.map((t, i) => `${i + 1}. ${t.title} (${t.plays} plays)`)
    : ['No plays this week.'];
  const lines = [
    `Hi ${name},`,
    `Plays: ${n.plays} (${change})`,
    `Unique listeners: ${n.uniqueListeners}`,
    `New followers: ${n.newFollowers}`,
    'Top tracks:',
    ...top,
  ];
  return {
    subject: 'Your weekly Ritmo report',
    html: layout('Your week on Ritmo', lines.map(esc), {
      label: 'Open analytics',
      url,
    }),
    text: plain(
      [...lines, 'Turn this report off in your email preferences.'],
      url,
    ),
  };
}

export function adminDigest(
  name: string,
  pendingReviews: number,
  openReports: number,
  url: string,
): Email {
  const lines = [
    `Hi ${name},`,
    `Pending reviews: ${pendingReviews}`,
    `Open reports: ${openReports}`,
  ];
  return {
    subject: `Admin digest: ${pendingReviews} pending, ${openReports} reports`,
    html: layout('Daily admin digest', lines.map(esc), {
      label: 'Open the review queue',
      url,
    }),
    text: plain(lines, url),
  };
}

export function blendInvite(
  name: string,
  inviterName: string,
  title: string,
  url: string,
): Email {
  const lines = [
    `Hi ${name},`,
    `${inviterName} invited you to join the Blend "${title}" on Ritmo.`,
    'Accept the invite to match your music tastes and get a shared playlist.',
  ];
  return {
    subject: `${inviterName} invited you to a Blend`,
    html: layout('Blend invite', lines.map(esc), {
      label: 'View invite',
      url,
    }),
    text: plain(lines, url),
  };
}

export function blendActivated(
  name: string,
  joinerName: string,
  title: string,
  matchScore: number | null,
  url: string,
): Email {
  const scoreNote =
    matchScore !== null ? ` Your taste match is ${matchScore}%.` : '';
  const lines = [
    `Hi ${name},`,
    `${joinerName} joined "${title}".${scoreNote}`,
    'Open the Blend to see your shared tracks and taste story.',
  ];
  return {
    subject: `Your Blend "${title}" is ready`,
    html: layout('Your Blend is ready', lines.map(esc), {
      label: 'Open Blend',
      url,
    }),
    text: plain(lines, url),
  };
}
