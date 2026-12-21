import { Agenda, VisibilitasAgenda } from '../types/sipramuka';

export interface AgendaViewerContext {
  role: 'admin' | 'organization' | 'member' | 'public';
  orgNames?: Array<string | undefined | null>;
  isMember?: boolean;
}

const normalizeOrgName = (value?: string | null): string =>
  String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();

export const resolveAgendaVisibility = (
  agenda: Pick<Agenda, 'visibilitas' | 'organisasiTarget' | 'ambalanPenyelenggara'>
): VisibilitasAgenda => {
  if (
    agenda.visibilitas === 'semua' ||
    agenda.visibilitas === 'anggota' ||
    agenda.visibilitas === 'organisasi'
  ) {
    return agenda.visibilitas;
  }

  const hasTargets =
    Array.isArray(agenda.organisasiTarget) &&
    agenda.organisasiTarget.some((item) => Boolean(item && item.trim()));

  if (hasTargets || Boolean(agenda.ambalanPenyelenggara?.trim())) {
    return 'organisasi';
  }

  return 'semua';
};

export const getAgendaTargetOrganizations = (
  agenda: Pick<Agenda, 'organisasiTarget' | 'ambalanPenyelenggara'>
): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of agenda.organisasiTarget || []) {
    const trimmed = String(item || '').trim();
    const key = normalizeOrgName(trimmed);
    if (!trimmed || seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }

  if (result.length === 0 && agenda.ambalanPenyelenggara?.trim()) {
    result.push(agenda.ambalanPenyelenggara.trim());
  }

  return result;
};

export const canViewAgenda = (
  agenda: Agenda | null | undefined,
  viewer: AgendaViewerContext
): boolean => {
  if (!agenda) return false;
  if (viewer.role === 'admin') return true;

  const visibility = resolveAgendaVisibility(agenda);

  if (visibility === 'semua') {
    return true;
  }

  if (visibility === 'anggota') {
    if (viewer.role === 'public') return false;
    if (viewer.role === 'organization') return true;
    return viewer.isMember !== false;
  }

  // visibility === 'organisasi'
  if (viewer.role === 'public') return false;
  if (viewer.role === 'member' && viewer.isMember === false) return false;

  const targets = new Set(
    getAgendaTargetOrganizations(agenda)
      .map((org) => normalizeOrgName(org))
      .filter(Boolean)
  );
  if (targets.size === 0) return false;

  const viewerOrgs = (viewer.orgNames || [])
    .map((org) => normalizeOrgName(org))
    .filter(Boolean);

  return viewerOrgs.some((org) => targets.has(org));
};

export interface AgendaVisibilityMeta {
  visibility: VisibilitasAgenda;
  targets: string[];
  label: string;
  shortLabel: string;
}

export const getAgendaVisibilityMeta = (agenda: Agenda): AgendaVisibilityMeta => {
  const visibility = resolveAgendaVisibility(agenda);
  const targets = visibility === 'organisasi' ? getAgendaTargetOrganizations(agenda) : [];

  if (visibility === 'semua') {
    return {
      visibility,
      targets: [],
      label: 'Publik (Semua Orang)',
      shortLabel: 'Publik',
    };
  }

  if (visibility === 'anggota') {
    return {
      visibility,
      targets: [],
      label: 'Khusus Anggota Terdaftar',
      shortLabel: 'Internal Anggota',
    };
  }

  if (targets.length === 1) {
    return {
      visibility,
      targets,
      label: `Khusus Organisasi: ${targets[0]}`,
      shortLabel: `Khusus ${targets[0]}`,
    };
  }

  if (targets.length > 1) {
    return {
      visibility,
      targets,
      label: `Khusus ${targets.length} Organisasi (${targets.join(', ')})`,
      shortLabel: `Khusus ${targets.length} Organisasi`,
    };
  }

  return {
    visibility,
    targets: [],
    label: 'Khusus Organisasi Internal',
    shortLabel: 'Internal Organisasi',
  };
};
